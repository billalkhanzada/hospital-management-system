import type { AuthContext } from "../../common/auth-context.js";
import { writeAudit } from "../../common/audit.js";
import { prisma } from "../../database/prisma.js";
import { encounterScope } from "../encounters/encounters.repository.js";
import { getPatient } from "./patients.operations.js";

const doctor = { select: { user: { select: { firstName: true, lastName: true } } } } as const;

// Collects one patient's whole record.
const loadRecord = async (auth: AuthContext, id: string) => {
  const patient = await getPatient(auth, id);
  const where = { patientId: id };
  const [history, visits, prescriptions, orders, documents, forms, appointments, policies, authorizations] = await Promise.all([
    prisma.patientMedicalHistory.findMany({ where, omit: { patientId: true, recordedById: true }, orderBy: { createdAt: "asc" } }),
    prisma.encounter.findMany({
      where: { patientId: id, ...encounterScope(auth) }, orderBy: { startedAt: "asc" }, omit: { organizationId: true, locationId: true, patientId: true, doctorId: true, importKey: true },
      include: { doctor, location: { select: { name: true } }, vitals: { omit: { encounterId: true, recordedById: true } }, diagnoses: { select: { code: true, description: true, type: true } }, procedures: { select: { code: true, name: true, units: true } }, treatmentPlans: { omit: { encounterId: true, patientId: true, recordedById: true } }, addenda: { select: { text: true, authorName: true, createdAt: true } }, submissions: { select: { answers: true, createdAt: true, form: { select: { name: true } } } } },
    }),
    prisma.prescription.findMany({ where, orderBy: { createdAt: "asc" }, select: { createdAt: true, status: true, notes: true, doctor, items: { omit: { id: true, prescriptionId: true } } } }),
    prisma.careOrder.findMany({ where, orderBy: { createdAt: "asc" }, select: { kind: true, title: true, sentTo: true, status: true, dueOn: true, resultText: true, createdAt: true, reviewedAt: true, reviewedByName: true } }),
    prisma.patientDocument.findMany({ where: { ...where, archivedAt: null }, orderBy: { createdAt: "asc" }, select: { fileName: true, category: true, createdAt: true } }),
    prisma.patientForm.findMany({ where: { ...where, status: "COMPLETED" }, orderBy: { createdAt: "asc" }, select: { name: true, kind: true, fields: true, answers: true, signerName: true, completedAt: true } }),
    prisma.appointment.findMany({ where, orderBy: { startsAt: "asc" }, select: { startsAt: true, status: true, reason: true, doctor, location: { select: { name: true } } } }),
    prisma.insurancePolicy.findMany({ where, select: { policyNumber: true, expiresOn: true, insurer: { select: { name: true } } } }),
    prisma.authorization.findMany({ where, select: { service: true, number: true, status: true, visitsApproved: true, startsOn: true, endsOn: true } }),
  ]);
  return { exportedAt: new Date().toISOString(), patient, history, visits, prescriptions, orders, documents, forms, appointments, policies, authorizations };
};

const escape = (value: unknown): string => String(value ?? "").replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);
const label = (key: string): string => key.replace(/([A-Z])/g, " $1").replace(/^./, (first) => first.toUpperCase()).replace(/ Id$/, " ID");
const isPlain = (value: unknown): boolean => value === null || typeof value !== "object" || value instanceof Date;

const showPlain = (value: unknown): string => {
  const text = value instanceof Date ? value.toISOString().replace("T", " ").slice(0, 16) : typeof value === "boolean" ? (value ? "Yes" : "No") : String(value ?? "");
  return escape(text.replace(/T00:00:00.000Z$/, "")).replaceAll("\n", "<br>");
};

// Draws any part of the record as nested lists, leaving out empty values.
const draw = (value: unknown): string => {
  if (Array.isArray(value)) return value.length ? `<ul>${value.map((item) => `<li>${draw(item)}</li>`).join("")}</ul>` : "None recorded";
  if (isPlain(value)) return showPlain(value);
  if (typeof (value as { toFixed?: unknown }).toFixed === "function") return escape((value as { toString: () => string }).toString());
  const rows = Object.entries(value as object).filter(([key, item]) => key !== "id" && item !== null && item !== "" && !(Array.isArray(item) && !item.length));
  return `<dl>${rows.map(([key, item]) => `<div><dt>${escape(label(key))}</dt><dd>${draw(item)}</dd></div>`).join("")}</dl>`;
};

const STYLE = "body{font:14px/1.5 system-ui,sans-serif;max-width:52rem;margin:2rem auto;padding:0 1rem;color:#111}h2{border-bottom:1px solid #999;margin-top:2rem}dl{margin:0}dl>div{display:grid;grid-template-columns:11rem 1fr;gap:.75rem}dt{color:#555}dd{margin:0}ul{margin:0;padding-inline-start:1.1rem}li{margin-bottom:.75rem}@media print{li{break-inside:avoid}}";

// Exports the full record as a page to read and print, or as data for another system.
export const exportRecord = async (auth: AuthContext, id: string, format: "html" | "json"): Promise<{ body: string; type: string; fileName: string }> => {
  const record = await loadRecord(auth, id);
  await writeAudit(prisma, auth, "patient.record_exported", "Patient", id, { format });
  const fileName = `record-${record.patient.patientNumber}.${format}`;
  if (format === "json") return { body: JSON.stringify(record, null, 2), type: "application/json; charset=utf-8", fileName };
  const { patient, exportedAt, forms, ...parts } = record;
  const answered = forms.map(({ fields, answers, ...form }) => ({ ...form, answers: Object.fromEntries((fields as { key: string; label: string; type: string }[]).filter((field) => field.type !== "file" && (answers as Record<string, unknown> | null)?.[field.key] !== undefined).map((field) => [field.label, (answers as Record<string, unknown>)[field.key]])) }));
  const title = `${patient.firstName} ${patient.lastName}, ${patient.patientNumber}`;
  const sections = Object.entries({ patient, ...parts, forms: answered }).map(([key, value]) => `<section><h2>${escape(label(key))}</h2>${draw(value)}</section>`).join("");
  return { body: `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${escape(title)}</title><style>${STYLE}</style></head><body><h1>${escape(title)}</h1><p>Exported ${escape(exportedAt.slice(0, 16).replace("T", " "))} UTC. Uploaded files are listed by name and downloaded separately.</p>${sections}</body></html>`, type: "text/html; charset=utf-8", fileName };
};
