import type { AuthContext } from "../../common/auth-context.js";
import { writeAudit } from "../../common/audit.js";
import { conflict, notFound } from "../../common/errors.js";
import { inTransaction, prisma } from "../../database/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { validateInput } from "../../validators/yup.pipe.js";
import { buildAnswersSchema, type FormField } from "../specialty-forms/specialty-forms.schemas.js";
import { lockOpenEncounter } from "./encounters.operations.js";
import type { DiagnosisInput, SubmissionInput, TreatmentPlanInput, VitalsInput } from "./encounters.schemas.js";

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

