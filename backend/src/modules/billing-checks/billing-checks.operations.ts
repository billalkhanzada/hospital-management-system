import * as Yup from "yup";
import { locationScope, type AuthContext } from "../../common/auth-context.js";
import { writeAudit } from "../../common/audit.js";
import { toCsv } from "../../common/csv.js";
import { appError, conflict, notFound } from "../../common/errors.js";
import { pageFields, toPage, toSkipTake } from "../../common/pagination.js";
import { dateRange, toLocal } from "../../common/time.js";
import { inTransaction, prisma } from "../../database/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { BillingStatus, Payer } from "../../generated/prisma/enums.js";
import { choice, idList, optionalDate, optionalId, optionalText, requiredNumber, requiredText } from "../../validators/fields.js";
import { checkVisit, visitChanged } from "./check-visit.js";

const code = Yup.string().trim().uppercase().matches(/^[A-Z0-9][A-Z0-9.-]{1,11}$/, "Use letters, numbers, dots or dashes").required("Code is required");
export const checkQuerySchema = Yup.object({
  ...pageFields, status: choice(BillingStatus, "Status"), locationId: optionalId("Location"), doctorId: optionalId("Doctor"), visitTypeId: optionalId("Visit type"),
  from: optionalDate("From date"), to: optionalDate("To date"), search: optionalText("Search", 80), changed: Yup.boolean().default(false),
});
export const codesSchema = Yup.object({
  diagnoses: Yup.array().of(Yup.object({ id: optionalId("Diagnosis"), code, description: requiredText("Diagnosis", 255) })).max(30).required(),
  procedures: Yup.array().of(Yup.object({ code, name: requiredText("Procedure", 255), units: requiredNumber("Units", 1, 999).integer() })).max(50).required()
    .test("unique", "Each procedure code can be listed once. Change its units instead.", (rows) => new Set(rows?.map((row) => row.code)).size === (rows?.length ?? 0)),
});
export const payerSchema = Yup.object({ payer: choice(Payer, "Payer").required("Payer is required") });
export const holdSchema = Yup.object({ reason: requiredText("Reason", 255) });
export const exportSchema = Yup.object({ encounterIds: idList("Visits").min(1, "Choose at least one visit").max(500), allowRepeat: Yup.boolean().default(false) });
type CheckQuery = Yup.InferType<typeof checkQuerySchema>;
type CodesInput = Yup.InferType<typeof codesSchema>;

const scope = (auth: AuthContext, locationId?: string | null) => ({ organizationId: auth.organizationId, locationId: locationScope(auth, locationId) });

const visitSelect = {
  id: true, startedAt: true, status: true, patient: { select: { id: true, firstName: true, lastName: true, patientNumber: true } }, location: { select: { id: true, name: true, timezone: true } },
  doctor: { select: { id: true, licenseNumber: true, user: { select: { firstName: true, lastName: true } } } }, appointment: { select: { visitType: { select: { id: true, name: true } } } },
} satisfies Prisma.EncounterSelect;

// Runs the first check for visits that have none yet.
const ensureChecked = async (auth: AuthContext): Promise<void> => {
  const waiting = await prisma.encounter.findMany({ where: { ...scope(auth), billingReview: null, importKey: null }, select: { id: true }, orderBy: { id: "desc" }, take: 200 });
  for (const { id } of waiting) await inTransaction((tx) => checkVisit(tx, auth, id));
};

const toWhere = (auth: AuthContext, query: Partial<CheckQuery>): Prisma.BillingReviewWhereInput => ({
  ...scope(auth, query.locationId), status: query.status, changedAfterExport: query.changed || undefined,
  encounter: {
    doctorId: query.doctorId ?? undefined, startedAt: query.from && query.to ? dateRange(query.from, query.to, auth.timezone) : undefined, appointment: query.visitTypeId ? { visitTypeId: query.visitTypeId } : undefined,
    patient: query.search ? { AND: query.search.split(/\s+/).map((word) => ({ OR: [{ firstName: { contains: word } }, { lastName: { contains: word } }, { patientNumber: { contains: word } }] })) } : undefined,
  },
});

const toVisit = ({ doctor, appointment, ...visit }: Prisma.EncounterGetPayload<{ select: typeof visitSelect }>) => ({ ...visit, doctor: { id: doctor.id, licenseNumber: doctor.licenseNumber, ...doctor.user }, visitType: appointment?.visitType ?? null });

export const listChecks = async (auth: AuthContext, query: CheckQuery) => {
  await ensureChecked(auth);
  const where = toWhere(auth, query);
  const [items, total, groups] = await Promise.all([
    prisma.billingReview.findMany({ where, omit: { organizationId: true, id: true }, include: { encounter: { select: visitSelect } }, orderBy: { encounter: { startedAt: "desc" } }, ...toSkipTake(query) }),
    prisma.billingReview.count({ where }), prisma.billingReview.groupBy({ by: ["status"], where: toWhere(auth, { ...query, status: undefined }), _count: { _all: true } }),
  ]);
  const counts = Object.fromEntries(Object.values(BillingStatus).map((status) => [status, groups.find((group) => group.status === status)?._count._all ?? 0]));
  return { ...toPage(items.map(({ encounter, ...row }) => ({ ...row, visit: toVisit(encounter) })), total, query), counts };
};

const assertVisit = async (auth: AuthContext, encounterId: string): Promise<void> => {
  if (!(await prisma.encounter.count({ where: { id: encounterId, ...scope(auth) } }))) throw notFound("Visit");
};

// Loads the codes and the check of one visit. The clinical note itself is not included.
export const getCheck = async (auth: AuthContext, encounterId: string) => {
  await assertVisit(auth, encounterId);
  await inTransaction((tx) => checkVisit(tx, auth, encounterId));
  await writeAudit(prisma, auth, "billing_check.viewed", "Encounter", encounterId);
  const { encounter, ...review } = await prisma.billingReview.findUniqueOrThrow({
    where: { encounterId }, omit: { organizationId: true, id: true },
    include: {
      authorization: { select: { id: true, number: true, service: true } },
      encounter: { select: { ...visitSelect, diagnoses: { select: { id: true, code: true, description: true, type: true }, orderBy: { createdAt: "asc" } }, procedures: { select: { id: true, code: true, name: true, units: true }, orderBy: { createdAt: "asc" } }, tasks: { where: { issueKey: { not: null }, status: { in: ["OPEN", "IN_PROGRESS"] } }, select: { id: true, issueKey: true, assignedTo: { select: { firstName: true, lastName: true } }, role: { select: { name: true } } } } } },
    },
  });
  const { diagnoses, procedures, tasks, ...visit } = encounter;
  const policies = await prisma.insurancePolicy.findMany({ where: { patientId: visit.patient.id }, select: { id: true, policyNumber: true, expiresOn: true, insurer: { select: { name: true } } } });
  return { ...review, visit: toVisit(visit), diagnoses, procedures, tasks, policies };
};

// Saves the billing codes. The signed note stays untouched, and an exported visit is flagged.
export const saveCodes = async (auth: AuthContext, encounterId: string, input: CodesInput): Promise<void> => {
  await assertVisit(auth, encounterId);
  await inTransaction(async (tx) => {
    const known = await tx.diagnosis.findMany({ where: { encounterId }, select: { id: true } });
    for (const { id, code: value, description } of input.diagnoses) {
      if (!id) await tx.diagnosis.create({ data: { encounterId, code: value, description, type: known.length ? "SECONDARY" : "PRIMARY", recordedById: auth.userId } });
      // The doctor's own wording is kept. Billing only sets the code.
      else if (known.some((item) => item.id === id)) await tx.diagnosis.update({ where: { id }, data: { code: value } });
      else throw notFound("Diagnosis");
    }
    await tx.encounterProcedure.deleteMany({ where: { encounterId } });
    await tx.encounterProcedure.createMany({ data: input.procedures.map((row) => ({ ...row, encounterId, createdById: auth.userId })) });
    await writeAudit(tx, auth, "encounter.codes_saved", "Encounter", encounterId, { diagnoses: input.diagnoses.length, procedures: input.procedures.length });
    // Marks the visit as changed for connected systems.
    await tx.encounter.update({ where: { id: encounterId }, data: { updatedAt: new Date() } });
    await visitChanged(tx, auth, encounterId);
    await checkVisit(tx, auth, encounterId);
  });
};

const updateReview = async (auth: AuthContext, encounterId: string, action: string, data: Prisma.BillingReviewUpdateInput): Promise<void> => {
  await assertVisit(auth, encounterId);
  await inTransaction(async (tx) => {
    await checkVisit(tx, auth, encounterId);
    await tx.billingReview.update({ where: { encounterId }, data });
    await writeAudit(tx, auth, action, "Encounter", encounterId);
    await checkVisit(tx, auth, encounterId);
  });
};

export const setPayer = (auth: AuthContext, encounterId: string, payer: Payer) => updateReview(auth, encounterId, "billing_check.payer_changed", { payer });
export const holdVisit = (auth: AuthContext, encounterId: string, holdReason: string) => updateReview(auth, encounterId, "billing_check.held", { holdReason });
export const releaseVisit = (auth: AuthContext, encounterId: string) => updateReview(auth, encounterId, "billing_check.released", { holdReason: null });

// Sends every open problem as a task to the person who can fix it.
export const sendFixes = async (auth: AuthContext, encounterId: string): Promise<{ sent: number }> => {
  await assertVisit(auth, encounterId);
  return inTransaction(async (tx) => {
    const { sent } = await checkVisit(tx, auth, encounterId, true);
    await writeAudit(tx, auth, "billing_check.fixes_sent", "Encounter", encounterId, { sent });
    return { sent };
  });
};

const HEADINGS = ["Visit ID", "Visit date", "Location", "Patient number", "External patient ID", "First name", "Last name", "Date of birth", "Payer", "Insurer", "Policy number", "Authorization number", "Doctor", "License number", "Visit type", "Diagnosis codes", "Procedure codes", "Units"];

const toRows = async (tx: Prisma.TransactionClient, encounterIds: string[]): Promise<string[][]> => {
  const reviews = await tx.billingReview.findMany({
    where: { encounterId: { in: encounterIds } }, orderBy: { encounter: { startedAt: "asc" } },
    include: { authorization: { select: { number: true } }, encounter: { select: { ...visitSelect, patient: { include: { insurancePolicies: { include: { insurer: { select: { name: true } } } } } }, diagnoses: { select: { code: true }, orderBy: [{ type: "asc" }, { createdAt: "asc" }] }, procedures: { select: { code: true, units: true }, orderBy: { createdAt: "asc" } } } } },
  });
  return reviews.map(({ payer, authorization, encounter: { patient, doctor, location, diagnoses, procedures, appointment, startedAt, id } }) => {
    const { date } = toLocal(startedAt, location.timezone);
    const policy = payer === "INSURANCE" ? patient.insurancePolicies.find((item) => !item.expiresOn || item.expiresOn.toISOString().slice(0, 10) >= date) : undefined;
    return [
      id, date, location.name, patient.patientNumber, patient.externalId ?? "", patient.firstName, patient.lastName, patient.dateOfBirth.toISOString().slice(0, 10), payer === "INSURANCE" ? "Insurance" : "Self-pay", policy?.insurer.name ?? "", policy?.policyNumber ?? "",
      (payer === "INSURANCE" && authorization?.number) || "", `${doctor.user.firstName} ${doctor.user.lastName}`, doctor.licenseNumber ?? "", appointment?.visitType?.name ?? "", diagnoses.map((item) => item.code ?? "").join(" "), procedures.map((item) => item.code).join(" "), procedures.map((item) => item.units).join(" "),
    ];
  });
};

// Exports ready visits. Each one is checked again first, and visits that left before need a clear yes.
export const exportVisits = (auth: AuthContext, input: Yup.InferType<typeof exportSchema>): Promise<string> =>
  inTransaction(async (tx) => {
    const encounterIds = [...new Set(input.encounterIds)].sort();
    if ((await tx.encounter.count({ where: { id: { in: encounterIds }, ...scope(auth) } })) !== encounterIds.length) throw notFound("Visit");
    let notReady = 0;
    for (const id of encounterIds) if (!["READY", "EXPORTED"].includes((await checkVisit(tx, auth, id)).status)) notReady += 1;
    if (notReady) throw conflict(`${notReady} of these visits are not ready. Fix them first, then export again.`);
    const repeatCount = await tx.billingReview.count({ where: { encounterId: { in: encounterIds }, exportCount: { gt: 0 } } });
    if (repeatCount && !input.allowRepeat) throw appError(409, "ALREADY_EXPORTED", `${repeatCount} of these visits were exported before. Exporting them again can create duplicate bills.`);
    const rows = await toRows(tx, encounterIds);
    await tx.billingReview.updateMany({ where: { encounterId: { in: encounterIds } }, data: { status: "EXPORTED", exportedAt: new Date(), exportCount: { increment: 1 }, changedAfterExport: false } });
    const { id } = await tx.billingExport.create({ data: { organizationId: auth.organizationId, createdById: auth.userId, createdByName: auth.userName, encounterIds, visitCount: encounterIds.length, repeatCount }, select: { id: true } });
    await writeAudit(tx, auth, "billing_check.exported", "BillingExport", id, { visits: encounterIds.length, repeatCount });
    return toCsv([HEADINGS, ...rows]);
  });

export const listExports = (auth: AuthContext) =>
  prisma.billingExport.findMany({ where: { organizationId: auth.organizationId }, select: { id: true, createdByName: true, visitCount: true, repeatCount: true, createdAt: true }, orderBy: { createdAt: "desc" }, take: 50 });
