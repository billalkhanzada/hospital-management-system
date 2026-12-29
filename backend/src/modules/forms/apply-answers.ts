import type { Prisma } from "../../generated/prisma/client.js";
import type { DocumentCategory, HistoryType } from "../../generated/prisma/enums.js";
import { dateOnly } from "../../common/time.js";
import { toIdentityKey } from "../patients/patients.operations.js";
import type { FormField, SavesTo } from "../specialty-forms/specialty-forms.schemas.js";

const PATIENT_FIELDS = ["phone", "email", "address", "city", "bloodGroup", "emergencyName", "emergencyPhone", "emergencyRelation", "guardianName", "guardianPhone", "guardianRelation"] as const satisfies readonly SavesTo[];
const HISTORY: Partial<Record<SavesTo, HistoryType>> = { allergies: "ALLERGY", conditions: "CONDITION", medicines: "MEDICATION", surgeries: "SURGERY", familyHistory: "FAMILY" };
export const FILE_CATEGORIES: Partial<Record<SavesTo, DocumentCategory>> = { insuranceCard: "INSURANCE_CARD", identity: "IDENTITY", referral: "REFERRAL" };
const LENGTHS: Record<(typeof PATIENT_FIELDS)[number], number> = { phone: 30, email: 190, address: 255, city: 80, bloodGroup: 5, emergencyName: 120, emergencyPhone: 30, emergencyRelation: 60, guardianName: 120, guardianPhone: 30, guardianRelation: 60 };
const NOTHING = /^(no|none|nil|nothing|n\/?a|no known allergies|nkda|-)\.?$/i;

const asText = (value: unknown): string => (typeof value === "string" || typeof value === "number" ? String(value).trim() : "");

// Splits "penicillin, latex" into separate entries and drops answers such as "none".
const toEntries = (value: unknown): string[] =>
  (Array.isArray(value) ? value.map(asText) : asText(value).split(/[,;\n]/)).map((item) => item.trim().slice(0, 150)).filter((item) => item && !NOTHING.test(item));

const isPhone = (value: string): boolean => /^\+?[0-9 ()-]{7,20}$/.test(value);
const isEmail = (value: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

// Updates contact details. A value that cannot be used is reported to staff instead.
const applyDetails = async (tx: Prisma.TransactionClient, patientId: string, answers: Map<SavesTo, unknown>): Promise<string[]> => {
  const problems: string[] = [];
  const patient = await tx.patient.findUniqueOrThrow({ where: { id: patientId } });
  const changes: Partial<Record<(typeof PATIENT_FIELDS)[number], string>> = {};
  for (const key of PATIENT_FIELDS) {
    const value = asText(answers.get(key)).slice(0, LENGTHS[key]);
    if (!value || value === patient[key]) continue;
    const isUsable = key === "email" ? isEmail(value) : key === "bloodGroup" ? /^(A|B|AB|O)[+-]$/.test(value) : key.toLowerCase().includes("phone") ? isPhone(value) : true;
    if (isUsable) changes[key] = value; else problems.push(key);
  }
  if (changes.phone) {
    const identityKey = toIdentityKey({ ...patient, dateOfBirth: patient.dateOfBirth.toISOString().slice(0, 10), phone: changes.phone });
    const isTaken = await tx.patient.count({ where: { organizationId: patient.organizationId, identityKey, id: { not: patientId } } });
    // Another record already has this name, birth date and phone. Staff compare them; nothing is merged.
    if (isTaken) { delete changes.phone; problems.push("phone"); } else Object.assign(changes, { identityKey });
  }
  if (Object.keys(changes).length) await tx.patient.update({ where: { id: patientId }, data: changes });
  return problems;
};

const applyHistory = async (tx: Prisma.TransactionClient, patientId: string, recordedById: string, answers: Map<SavesTo, unknown>): Promise<void> => {
  const known = await tx.patientMedicalHistory.findMany({ where: { patientId }, select: { type: true, title: true } });
  const has = new Set(known.map((entry) => `${entry.type}:${entry.title.toLowerCase()}`));
  for (const [key, type] of Object.entries(HISTORY) as [SavesTo, HistoryType][]) {
    for (const title of toEntries(answers.get(key))) {
      const id = `${type}:${title.toLowerCase()}`;
      if (has.has(id)) continue;
      has.add(id);
      await tx.patientMedicalHistory.create({ data: { patientId, type, title, detail: "Reported by the patient", recordedById } });
    }
  }
};

// Saves the policy when the insurer is on the clinic's list.
const applyInsurance = async (tx: Prisma.TransactionClient, organizationId: string, patientId: string, answers: Map<SavesTo, unknown>): Promise<string[]> => {
  const [name, policyNumber, expires] = [asText(answers.get("insurer")), asText(answers.get("policyNumber")).slice(0, 60), asText(answers.get("policyExpiresOn"))];
  if (!name && !policyNumber) return [];
  const insurer = name ? await tx.insurer.findFirst({ where: { organizationId, name, isActive: true }, select: { id: true } }) : null;
  if (!insurer || !policyNumber) return ["insurance"];
  const data = { policyNumber, expiresOn: expires ? dateOnly(expires) : undefined };
  await tx.insurancePolicy.upsert({ where: { patientId_insurerId: { patientId, insurerId: insurer.id } }, create: { ...data, patientId, insurerId: insurer.id, coveragePercent: 100 }, update: data });
  return [];
};

type SubmittedForm = { organizationId: string; patientId: string; sentById: string; fields: FormField[] };

// Writes the patient's answers into the record, so staff do not type them again.
// Returns the parts that staff must check by hand.
export const applyAnswers = async (tx: Prisma.TransactionClient, form: SubmittedForm, given: Record<string, unknown>): Promise<string[]> => {
  const answers = new Map(form.fields.flatMap((field): [SavesTo, unknown][] => (field.savesTo && field.key in given ? [[field.savesTo, given[field.key]]] : [])));
  if (!answers.size) return [];
  const problems = await applyDetails(tx, form.patientId, answers);
  await applyHistory(tx, form.patientId, form.sentById, answers);
  return [...problems, ...(await applyInsurance(tx, form.organizationId, form.patientId, answers))];
};

// Fills a new form with what the clinic already knows, for the patient to confirm.
export const prefillAnswers = async (tx: Prisma.TransactionClient, patientId: string, fields: FormField[]): Promise<Record<string, unknown>> => {
  const [patient, history, policy, past] = await Promise.all([
    tx.patient.findUniqueOrThrow({ where: { id: patientId } }), tx.patientMedicalHistory.findMany({ where: { patientId, status: "ACTIVE" }, select: { type: true, title: true } }),
    tx.insurancePolicy.findFirst({ where: { patientId }, orderBy: { id: "desc" }, include: { insurer: { select: { name: true } } } }),
    tx.patientForm.findMany({ where: { patientId, kind: "INTAKE", status: "COMPLETED" }, orderBy: { completedAt: "desc" }, take: 5, select: { fields: true, answers: true } }),
  ]);
  const fromRecord = (key: SavesTo): unknown => {
    if ((PATIENT_FIELDS as readonly string[]).includes(key)) return patient[key as (typeof PATIENT_FIELDS)[number]];
    if (key === "insurer") return policy?.insurer.name;
    if (key === "policyNumber") return policy?.policyNumber;
    if (key === "policyExpiresOn") return policy?.expiresOn?.toISOString().slice(0, 10);
    return history.filter((entry) => entry.type === HISTORY[key]).map((entry) => entry.title).join(", ");
  };
  const isUsable = (field: FormField, value: unknown): boolean =>
    field.type === "select" ? field.options.includes(String(value)) : field.type === "multiselect" ? Array.isArray(value) && value.every((item) => field.options.includes(String(item))) : !Array.isArray(value);
  return Object.fromEntries(fields.filter((field) => field.type !== "file").flatMap((field) => {
    const earlier = past.find((form) => (form.fields as FormField[]).some((other) => other.key === field.key && other.type === field.type) && (form.answers as Record<string, unknown> | null)?.[field.key] !== undefined);
    const value = (field.savesTo ? fromRecord(field.savesTo) : undefined) || (earlier?.answers as Record<string, unknown> | undefined)?.[field.key];
    return value !== undefined && value !== null && value !== "" && isUsable(field, value) ? [[field.key, value]] : [];
  }));
};
