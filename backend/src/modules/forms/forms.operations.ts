import * as Yup from "yup";
import { createAccessLink, openAccessLink } from "../../common/access-links.js";
import type { AuthContext } from "../../common/auth-context.js";
import { writeAudit } from "../../common/audit.js";
import { conflict, invalid, notFound } from "../../common/errors.js";
import { inTransaction, prisma } from "../../database/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { optionalText, requiredId } from "../../validators/fields.js";
import { validateInput } from "../../validators/yup.pipe.js";
import { messagePatient } from "../messages/messages.operations.js";
import { createNotification } from "../notifications/notifications.repository.js";
import { getActivePatient, getPatient } from "../patients/patients.operations.js";
import { buildAnswersSchema, type FormField } from "../specialty-forms/specialty-forms.schemas.js";

export const sendFormSchema = Yup.object({ templateId: requiredId("Form"), sendMessage: Yup.boolean().default(true) });
const plainObject = Yup.mixed<object>((value): value is object => typeof value === "object" && value !== null && !Array.isArray(value));
export const completeFormSchema = Yup.object({
  answers: plainObject.default({}), signerName: optionalText("Full name", 160),
  signature: Yup.string().max(300_000, "The signature is too large").matches(/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/=]+$/, { message: "Sign in the box", excludeEmptyString: true }),
});
export type CompleteFormInput = Yup.InferType<typeof completeFormSchema>;

const LINK_DAYS = 14;
const publicSelect = { id: true, kind: true, name: true, body: true, fields: true, status: true, completedAt: true, patient: { select: { firstName: true } }, organization: { select: { name: true, brandColor: true } } } as const;

export const listForms = async (auth: AuthContext, patientId: string) => {
  await getPatient(auth, patientId);
  return prisma.patientForm.findMany({ where: { patientId }, select: { id: true, kind: true, name: true, status: true, completedAt: true, createdAt: true }, orderBy: { createdAt: "desc" } });
};

export const getForm = async (auth: AuthContext, id: string) => {
  const form = await prisma.patientForm.findFirst({ where: { id, organizationId: auth.organizationId }, omit: { organizationId: true } });
  if (!form) throw notFound("Form");
  await getPatient(auth, form.patientId);
  await writeAudit(prisma, auth, "form.viewed", "Patient", form.patientId, { formId: id });
  return form;
};

// Gives a patient a form. The link also works on a tablet at the front desk.
export const sendForm = async (auth: AuthContext, patientId: string, input: Yup.InferType<typeof sendFormSchema>): Promise<{ id: string; link: string; messageId: string | null }> => {
  await getActivePatient(auth, patientId);
  const template = await prisma.formTemplate.findFirst({ where: { id: input.templateId, organizationId: auth.organizationId, isActive: true } });
  if (!template) throw invalid("Choose a listed form.", { templateId: "Choose a listed form" });
  const { name, kind, body, fields } = template;
  const form = await prisma.patientForm.create({ data: { organizationId: auth.organizationId, patientId, templateId: template.id, name, kind, body, fields: fields as Prisma.InputJsonValue, sentById: auth.userId } });
  const link = await createAccessLink(prisma, auth.organizationId, "FORM", form.id, LINK_DAYS);
  await writeAudit(prisma, auth, "form.sent", "Patient", patientId, { formId: form.id });
  let messageId: string | null = null;
  if (input.sendMessage) {
    const patient = await prisma.patient.findUniqueOrThrow({ where: { id: patientId }, include: { organization: { select: { name: true } } } });
    messageId = await messagePatient(auth.organizationId, patient, { kind: "form", subject: `${patient.organization.name}: ${name}`, body: `Hello ${patient.firstName},\n\nPlease fill in "${name}" before your visit: ${link}\n\n${patient.organization.name}` });
  }
  return { id: form.id, link, messageId };
};

export const cancelForm = async (auth: AuthContext, id: string): Promise<void> => {
  const form = await getForm(auth, id);
  const changed = await prisma.patientForm.updateMany({ where: { id, status: "SENT" }, data: { status: "CANCELLED" } });
  if (!changed.count) throw conflict("A completed form stays on record.");
  await writeAudit(prisma, auth, "form.cancelled", "Patient", form.patientId, { formId: id });
};

const loadPublicForm = async (id: string) => {
  const form = await prisma.patientForm.findUnique({ where: { id }, select: publicSelect });
  if (!form || form.status === "CANCELLED") throw notFound("Form");
  return form;
};

export const openForm = async (token: string | undefined) => loadPublicForm((await openAccessLink(prisma, "FORM", token)).referenceId);

// Saves the patient's answers and signature once.
export const completeForm = async (id: string, input: CompleteFormInput, ip?: string): Promise<void> => {
  const form = await prisma.patientForm.findUnique({ where: { id } });
  if (!form || form.status !== "SENT") throw conflict("This form was already completed or withdrawn.");
  if (form.kind === "CONSENT" && !(input.signerName && input.signature)) throw invalid("Please check the highlighted fields.", { signerName: input.signerName ? "" : "Full name is required", signature: input.signature ? "" : "Sign in the box" });
  const answers = (await validateInput(buildAnswersSchema(form.fields as FormField[]), input.answers)) as Prisma.InputJsonObject;
  await inTransaction(async (tx) => {
    const saved = await tx.patientForm.updateMany({ where: { id, status: "SENT" }, data: { status: "COMPLETED", answers, signerName: input.signerName, signature: input.signature || null, signerIp: ip?.slice(0, 64), completedAt: new Date() } });
    if (!saved.count) throw conflict("This form was already completed.");
    await createNotification(tx, form.sentById, "SYSTEM", "Form completed", `A patient completed "${form.name}".`, `/patients/${form.patientId}`);
    await writeAudit(tx, { organizationId: form.organizationId, userId: null }, "form.completed", "Patient", form.patientId, { formId: id });
  });
};

export const completeByLink = async (token: string | undefined, input: CompleteFormInput, ip?: string): Promise<void> => {
  const { referenceId } = await openAccessLink(prisma, "FORM", token);
  await completeForm(referenceId, input, ip);
};

export const listOpenForms = (patientIds: string[]) =>
  prisma.patientForm.findMany({ where: { patientId: { in: patientIds }, status: { not: "CANCELLED" } }, select: { ...publicSelect, patientId: true }, orderBy: { createdAt: "desc" } });
