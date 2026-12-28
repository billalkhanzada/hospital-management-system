import type { Request } from "express";
import * as Yup from "yup";
import { systemAuth, type AuthContext } from "../../common/auth-context.js";
import { writeAudit } from "../../common/audit.js";
import { createToken, sha256 } from "../../common/crypto.js";
import { appError, invalid, notFound, unauthorized } from "../../common/errors.js";
import { prisma } from "../../database/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { requiredText } from "../../validators/fields.js";
import { saveResults } from "../labs/labs.operations.js";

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

type Resource = { resourceType: string; id?: string } & Record<string, unknown>;
const bundle = (total: number, resources: Resource[]) => ({ resourceType: "Bundle", type: "searchset", total, entry: resources.map((resource) => ({ resource })) });
const subject = (patientId: string) => ({ reference: `Patient/${patientId}` });

const toPatient = (row: Prisma.PatientModel): Resource => ({
  resourceType: "Patient", id: row.id, active: !row.archivedAt, identifier: [{ system: "urn:clinic:patient-number", value: row.patientNumber }], name: [{ family: row.lastName, given: [row.firstName] }],
  gender: { FEMALE: "female", MALE: "male", OTHER: "other", UNDISCLOSED: "unknown" }[row.gender], birthDate: row.dateOfBirth.toISOString().slice(0, 10), telecom: [{ system: "phone", value: row.phone }, ...(row.email ? [{ system: "email", value: row.email }] : [])],
});

export const fhirQuerySchema = Yup.object({ patient: Yup.string().matches(/^[0-9a-f-]{36}$/i, "patient must be an id"), _count: Yup.number().integer().min(1).max(100).default(50), _offset: Yup.number().integer().min(0).default(0) });
type FhirQuery = Yup.InferType<typeof fhirQuerySchema>;

const LOADERS: Record<string, (organizationId: string, page: { take: number; skip: number }, patientId?: string) => Promise<ReturnType<typeof bundle>>> = {
  Patient: async (organizationId, page, id) => {
    const where = { organizationId, id };
    const [rows, total] = await Promise.all([prisma.patient.findMany({ where, ...page, orderBy: { id: "asc" } }), prisma.patient.count({ where })]);
    return bundle(total, rows.map(toPatient));
  },
  Appointment: async (organizationId, page, patientId) => {
    const where = { organizationId, patientId };
    const [rows, total] = await Promise.all([prisma.appointment.findMany({ where, ...page, orderBy: { id: "asc" } }), prisma.appointment.count({ where })]);
    const status = { SCHEDULED: "booked", CHECKED_IN: "checked-in", IN_PROGRESS: "arrived", COMPLETED: "fulfilled", CANCELLED: "cancelled", NO_SHOW: "noshow" } as const;
    return bundle(total, rows.map((row) => ({ resourceType: "Appointment", id: row.id, status: status[row.status], start: row.startsAt.toISOString(), end: row.endsAt.toISOString(), participant: [{ actor: subject(row.patientId), status: "accepted" }] })));
  },
  Observation: async (organizationId, page, patientId) => {
    const where = { value: { not: null }, order: { organizationId, patientId, reviewedAt: { not: null } } } satisfies Prisma.LabOrderItemWhereInput;
    const [rows, total] = await Promise.all([prisma.labOrderItem.findMany({ where, ...page, orderBy: { id: "asc" }, include: { order: { select: { patientId: true } }, test: { select: { code: true } } } }), prisma.labOrderItem.count({ where })]);
    return bundle(total, rows.map((row) => ({
      resourceType: "Observation", id: row.id, status: "final", code: { coding: [{ system: "urn:clinic:lab-test", code: row.test.code, display: row.name }], text: row.name }, subject: subject(row.order.patientId), effectiveDateTime: row.resultedAt?.toISOString(),
      ...(row.value && /^-?\d+(\.\d+)?$/.test(row.value) ? { valueQuantity: { value: Number(row.value), unit: row.unit ?? undefined } } : { valueString: row.value }),
    })));
  },
  MedicationRequest: async (organizationId, page, patientId) => {
    const where = { prescription: { patientId, encounter: { organizationId } } } satisfies Prisma.PrescriptionItemWhereInput;
    const [rows, total] = await Promise.all([prisma.prescriptionItem.findMany({ where, ...page, orderBy: { id: "asc" }, include: { prescription: { select: { patientId: true, status: true, createdAt: true } } } }), prisma.prescriptionItem.count({ where })]);
    return bundle(total, rows.map((row) => ({ resourceType: "MedicationRequest", id: row.id, status: row.prescription.status === "ACTIVE" ? "active" : "cancelled", intent: "order", medicationCodeableConcept: { text: row.medicine }, subject: subject(row.prescription.patientId), authoredOn: row.prescription.createdAt.toISOString(), dosageInstruction: [{ text: `${row.dosage}, ${row.frequency}, ${row.durationDays} days` }] })));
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

// Reads an HL7 v2 result message from a lab system and fills the matching order.
export const receiveHl7 = async (auth: AuthContext, body: unknown): Promise<string> => {
  if (typeof body !== "string" || !body.startsWith("MSH|")) throw invalid("Send an HL7 v2 message as plain text.");
  const segments = body.split(/\r\n|\r|\n/).filter(Boolean).map((line) => line.split("|"));
  const messageId = segments[0]?.[9] ?? "";
  const orderNumber = segments.find(([name]) => name === "OBR")?.[2]?.split("^")[0] ?? "";
  const order = await prisma.labOrder.findFirst({ where: { organizationId: auth.organizationId, orderNumber }, include: { items: { include: { test: { select: { code: true } } } } } });
  if (!order) throw appError(422, "HL7_REJECTED", acknowledge(messageId, "AE", "Order not found"));
  const results = segments.filter(([name]) => name === "OBX").flatMap((fields) => {
    const code = fields[3]?.split("^")[0]?.toUpperCase();
    const item = order.items.find((row) => row.test.code === code);
    const value = fields[5]?.trim().slice(0, 120);
    return item && value ? [{ itemId: item.id, value }] : [];
  });
  if (!results.length) throw appError(422, "HL7_REJECTED", acknowledge(messageId, "AE", "No matching test codes"));
  await saveResults(auth, order.id, { results });
  return acknowledge(messageId, "AA");
};
