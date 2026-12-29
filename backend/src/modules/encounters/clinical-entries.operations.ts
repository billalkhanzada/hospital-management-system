import type { AuthContext } from "../../common/auth-context.js";
import { writeAudit } from "../../common/audit.js";
import { appError, conflict, forbidden, notFound } from "../../common/errors.js";
import { toPage } from "../../common/pagination.js";
import { inTransaction, prisma } from "../../database/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { validateInput } from "../../validators/yup.pipe.js";
import { buildAnswersSchema, type FormField } from "../specialty-forms/specialty-forms.schemas.js";
import { lockOpenEncounter } from "./encounters.operations.js";
import * as repository from "./encounters.repository.js";
import { checkSafety } from "./safety.operations.js";
import type { DiagnosisInput, PrescriptionInput, PrescriptionQuery, SafetyInput, SubmissionInput, TreatmentPlanInput, VitalsInput } from "./encounters.schemas.js";

type Created = { id: string };
type OpenEncounter = Awaited<ReturnType<typeof lockOpenEncounter>>;

// Adds one record to an open visit and writes the audit entry with it.
const addEntry = (auth: AuthContext, encounterId: string, action: string, create: (tx: Prisma.TransactionClient, encounter: OpenEncounter) => Promise<Created>): Promise<Created> =>
  inTransaction(async (tx) => {
    const encounter = await lockOpenEncounter(tx, auth, encounterId);
    const { id } = await create(tx, encounter);
    await writeAudit(tx, auth, action, "Encounter", encounterId, { entryId: id });
    return { id };
  });

export const addVitals = (auth: AuthContext, encounterId: string, input: VitalsInput) =>
  addEntry(auth, encounterId, "vitals.recorded", (tx) => tx.vital.create({ data: { ...input, encounterId, recordedById: auth.userId } }));

export const addDiagnosis = (auth: AuthContext, encounterId: string, input: DiagnosisInput) =>
  addEntry(auth, encounterId, "diagnosis.added", (tx) => tx.diagnosis.create({ data: { ...input, encounterId, recordedById: auth.userId } }));

export const addTreatmentPlan = (auth: AuthContext, encounterId: string, input: TreatmentPlanInput) =>
  addEntry(auth, encounterId, "treatment_plan.added", (tx, encounter) =>
    tx.treatmentPlan.create({ data: { ...input, encounterId, patientId: encounter.patientId, recordedById: auth.userId } }));

// Writes a prescription in the name of the signed-in doctor.
export const addPrescription = (auth: AuthContext, encounterId: string, { items, notes, overrideReason }: PrescriptionInput) => {
  const { doctorId } = auth;
  if (!doctorId) throw forbidden("Only doctors can write prescriptions.");
  return addEntry(auth, encounterId, "prescription.created", async (tx, encounter) => {
    const warnings = await checkSafety(tx, auth.organizationId, encounter.patientId, items);
    if (warnings.length && !overrideReason) throw appError(409, "SAFETY_WARNING", `Check before prescribing. ${warnings.map((warning) => warning.text).join(" ")}`, { overrideReason: "Write why you still want to prescribe this" });
    return tx.prescription.create({ data: { notes, encounterId, doctorId, patientId: encounter.patientId, safetyWarnings: warnings.length ? warnings : undefined, overrideReason: warnings.length ? overrideReason : null, items: { create: items } } });
  });
};

// Lists warnings while the doctor is still writing.
export const previewSafety = async (auth: AuthContext, encounterId: string, { items }: SafetyInput) => {
  const encounter = await prisma.encounter.findFirst({ where: { id: encounterId, ...repository.encounterScope(auth) }, select: { patientId: true } });
  if (!encounter) throw notFound("Visit");
  return checkSafety(prisma, auth.organizationId, encounter.patientId, items);
};

// Checks answers against the stored questions before saving them.
export const submitForm = async (auth: AuthContext, encounterId: string, input: SubmissionInput) => {
  const form = await prisma.specialtyForm.findFirst({ where: { id: input.formId, organizationId: auth.organizationId, isActive: true } });
  if (!form) throw notFound("Form");
  const answers = (await validateInput(buildAnswersSchema(form.fields as FormField[], input.answers), input.answers)) as Prisma.InputJsonObject;
  return addEntry(auth, encounterId, "form.submitted", (tx, encounter) => {
    if (form.specialty !== encounter.specialty) throw conflict("This form belongs to another specialty.");
    return tx.specialtyFormSubmission.create({ data: { formId: form.id, encounterId, patientId: encounter.patientId, answers, submittedById: auth.userId } });
  });
};

export const listPrescriptions = async (auth: AuthContext, query: PrescriptionQuery) => {
  const { items, total } = await repository.findPrescriptions(prisma, auth, query);
  return toPage(items, total, query);
};

// Cancels a prescription. It stays visible with the reason.
export const cancelPrescription = async (auth: AuthContext, id: string, cancelReason: string): Promise<void> => {
  if (!auth.doctorId) throw forbidden("Only doctors can cancel prescriptions.");
  const found = await prisma.prescription.findFirst({ where: { id, encounter: repository.encounterScope(auth) }, select: { id: true } });
  if (!found) throw notFound("Prescription");
  const changed = await prisma.prescription.updateMany({ where: { id, status: "ACTIVE" }, data: { status: "CANCELLED", cancelReason } });
  if (!changed.count) throw conflict("This prescription is already cancelled.");
  await writeAudit(prisma, auth, "prescription.cancelled", "Prescription", id);
};
