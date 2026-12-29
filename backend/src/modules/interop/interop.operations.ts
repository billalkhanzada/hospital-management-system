import type { Request } from "express";
import * as Yup from "yup";
import { systemAuth, type AuthContext } from "../../common/auth-context.js";
import { writeAudit } from "../../common/audit.js";
import { createToken, sha256 } from "../../common/crypto.js";
import { appError, invalid, notFound, unauthorized } from "../../common/errors.js";
import { prisma } from "../../database/prisma.js";
import { requiredText } from "../../validators/fields.js";
import { subject, toAppointmentResource, toPatientResource, type Resource } from "./fhir-resources.js";
import { addResult } from "../care-orders/care-orders.operations.js";

export const apiKeySchema = Yup.object({ name: requiredText("Name", 80) });

export const listApiKeys = (auth: AuthContext) => prisma.apiKey.findMany({ where: { organizationId: auth.organizationId, revokedAt: null }, select: { id: true, name: true, prefix: true, lastUsedAt: true, createdAt: true }, orderBy: { createdAt: "desc" } });

// Creates a key for another system. It is shown once and stored only as a hash.
export const createApiKey = async (auth: AuthContext, name: string): Promise<{ key: string }> => {
  const key = `ck_${createToken()}`;
  const row = await prisma.apiKey.create({ data: { organizationId: auth.organizationId, name, prefix: key.slice(0, 10), keyHash: sha256(key) }, select: { id: true } });
  await writeAudit(prisma, auth, "api_key.created", "ApiKey", row.id);
  return { key };
};

export const revokeApiKey = async (auth: AuthContext, id: string): Promise<void> => {
  const changed = await prisma.apiKey.updateMany({ where: { id, organizationId: auth.organizationId, revokedAt: null }, data: { revokedAt: new Date() } });
  if (!changed.count) throw notFound("API key");
  await writeAudit(prisma, auth, "api_key.revoked", "ApiKey", id);
};

// Finds the clinic behind the key of a calling system.
export const identifyCaller = async (request: Request): Promise<AuthContext> => {
  const key = request.get("authorization")?.match(/^Bearer (ck_\S+)$/)?.[1];
  const row = key ? await prisma.apiKey.findUnique({ where: { keyHash: sha256(key) }, include: { organization: { select: { timezone: true, status: true } } } }) : null;
  if (!row || row.revokedAt || row.organization.status === "SUSPENDED") throw unauthorized("The API key is not valid.");
  await prisma.apiKey.update({ where: { id: row.id }, data: { lastUsedAt: new Date() } });
  return systemAuth(row.organizationId, row.organization.timezone);
};

const bundle = (total: number, resources: Resource[]) => ({ resourceType: "Bundle", type: "searchset", total, entry: resources.map((resource) => ({ resource })) });

export const fhirQuerySchema = Yup.object({ patient: Yup.string().matches(/^[0-9a-f-]{36}$/i, "patient must be an id"), _count: Yup.number().integer().min(1).max(100).default(50), _offset: Yup.number().integer().min(0).default(0) });
type FhirQuery = Yup.InferType<typeof fhirQuerySchema>;

const LOADERS: Record<string, (organizationId: string, page: { take: number; skip: number }, patientId?: string) => Promise<ReturnType<typeof bundle>>> = {
  Patient: async (organizationId, page, id) => {
    const where = { organizationId, id };
    const [rows, total] = await Promise.all([prisma.patient.findMany({ where, ...page, orderBy: { id: "asc" } }), prisma.patient.count({ where })]);
    return bundle(total, rows.map(toPatientResource));
  },
  Appointment: async (organizationId, page, patientId) => {
    const where = { organizationId, patientId };
    const [rows, total] = await Promise.all([prisma.appointment.findMany({ where, ...page, orderBy: { id: "asc" } }), prisma.appointment.count({ where })]);
    return bundle(total, rows.map(toAppointmentResource));
  },
  // Signed visits only, so a draft never leaves the clinic.
  Encounter: async (organizationId, page, patientId) => {
    const where = { organizationId, patientId, status: "SIGNED" as const };
    const [rows, total] = await Promise.all([prisma.encounter.findMany({ where, ...page, orderBy: { id: "asc" }, include: { diagnoses: { select: { code: true, description: true } } } }), prisma.encounter.count({ where })]);
    return bundle(total, rows.map((row) => ({
      resourceType: "Encounter", id: row.id, status: "finished", class: { system: "http://terminology.hl7.org/CodeSystem/v3-ActCode", code: "AMB", display: "ambulatory" }, subject: subject(row.patientId), period: { start: row.startedAt.toISOString(), end: row.signedAt?.toISOString() },
      reasonCode: [{ text: row.chiefComplaint }, ...row.diagnoses.map((item) => ({ ...(item.code ? { coding: [{ system: "http://hl7.org/fhir/sid/icd-10-cm", code: item.code, display: item.description }] } : {}), text: item.description }))],
    })));
  },
};

export const describeServer = () => ({
  resourceType: "CapabilityStatement", status: "active", kind: "instance", fhirVersion: "4.0.1", format: ["json"], date: "2026-12-28",
  rest: [{ mode: "server", resource: Object.keys(LOADERS).map((type) => ({ type, interaction: [{ code: "search-type" }], searchParam: [{ name: type === "Patient" ? "_id" : "patient", type: "reference" }] })) }],
});

// Answers a read-only FHIR R4 search for one resource type.
export const searchFhir = async (auth: AuthContext, type: string, query: FhirQuery) => {
  const load = Object.hasOwn(LOADERS, type) ? LOADERS[type] : undefined;
  if (!load) throw notFound("Resource type");
  await writeAudit(prisma, auth, "fhir.read", type, null);
  return load(auth.organizationId, { take: query._count, skip: query._offset }, query.patient);
};

const acknowledge = (id: string, code: "AA" | "AE", text = ""): string => `MSH|^~\\&|CLINIC|||||${""}|ACK^R01|${id}|P|2.5\rMSA|${code}|${id}|${text}\r`;

// Turns one HL7 result line into words, such as "Hemoglobin: 13.5 g/dL (12-16), high".
const toResultLine = (fields: string[]): string => {
  const [code, label] = fields[3]?.split("^") ?? [];
  const [value, unit, range, flag] = [fields[5]?.trim(), fields[6]?.split("^")[0], fields[7]?.trim(), fields[8]?.trim()];
  if (!value) return "";
  const note = flag && flag !== "N" ? ({ H: ", high", L: ", low" }[flag] ?? `, ${flag}`) : "";
  return `${label || code || "Result"}: ${value}${unit ? ` ${unit}` : ""}${range ? ` (${range})` : ""}${note}`;
};

// Reads an HL7 v2 result message from a lab and adds it to the matching order for a person to review.
export const receiveHl7 = async (auth: AuthContext, body: unknown): Promise<string> => {
  if (typeof body !== "string" || !body.startsWith("MSH|")) throw invalid("Send an HL7 v2 message as plain text.");
  const segments = body.split(/\r\n|\r|\n/).filter(Boolean).map((line) => line.split("|"));
  const messageId = segments[0]?.[9] ?? "";
  const orderId = segments.find(([name]) => name === "OBR")?.[2]?.split("^")[0] ?? "";
  const order = await prisma.careOrder.findFirst({ where: { organizationId: auth.organizationId, id: orderId }, select: { id: true, status: true } });
  if (!order) throw appError(422, "HL7_REJECTED", acknowledge(messageId, "AE", "Order not found"));
  // A lab may send the same message twice. The first result stays.
  if (order.status !== "ORDERED" && order.status !== "SENT") throw appError(422, "HL7_REJECTED", acknowledge(messageId, "AE", "Order already has a result"));
  const lines = segments.filter(([name]) => name === "OBX").map(toResultLine).filter(Boolean);
  if (!lines.length) throw appError(422, "HL7_REJECTED", acknowledge(messageId, "AE", "No results in the message"));
  await addResult(auth, order.id, lines.join("\n").slice(0, 5000), undefined);
  return acknowledge(messageId, "AA");
};
