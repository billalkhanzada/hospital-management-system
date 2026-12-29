import * as Yup from "yup";
import { createAccessLink, openAccessLink } from "../../common/access-links.js";
import type { AuthContext } from "../../common/auth-context.js";
import { writeAudit } from "../../common/audit.js";
import { conflict, invalid, notFound } from "../../common/errors.js";
import { inTransaction, prisma } from "../../database/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { readModulesOff } from "../../common/modules.js";
import { pageFields, toPage, toSkipTake } from "../../common/pagination.js";
import { DAY } from "../../common/time.js";
import { FormStatus } from "../../generated/prisma/enums.js";
import { choice, optionalId, optionalText, requiredId, requiredText } from "../../validators/fields.js";
import { validateInput } from "../../validators/yup.pipe.js";
import { messagePatient } from "../messages/messages.operations.js";
import { storeDocument, type UploadedDocument } from "../patients/documents.operations.js";
import { openRecords, patientScope } from "../patients/patients.repository.js";
import { createNotification, findRecipients } from "../notifications/notifications.repository.js";
import { getActivePatient, getPatient } from "../patients/patients.operations.js";
import { systemAuth } from "../../common/auth-context.js";
import { patientChanged } from "../billing-checks/check-visit.js";
import { reviewedOnly } from "./translations.operations.js";
import { applyAnswers, FILE_CATEGORIES, prefillAnswers } from "./apply-answers.js";
import { buildAnswersSchema, visibleFields, type FormField } from "../specialty-forms/specialty-forms.schemas.js";

export const sendFormSchema = Yup.object({ templateId: requiredId("Form"), sendMessage: Yup.boolean().default(true) });
const plainObject = Yup.mixed<object>((value): value is object => typeof value === "object" && value !== null && !Array.isArray(value));
export const completeFormSchema = Yup.object({
  answers: plainObject.default({}), signerName: optionalText("Full name", 160),
  signature: Yup.string().max(300_000, "The signature is too large").matches(/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/=]+$/, { message: "Sign in the box", excludeEmptyString: true }),
});
export const progressSchema = Yup.object({ answers: plainObject.default({}) });
export const formFileSchema = Yup.object({ key: Yup.string().max(40).required("Question is required") });
export const correctionSchema = Yup.object({ note: requiredText("Note", 500) });
export const intakeQuerySchema = Yup.object({ ...pageFields, locationId: optionalId("Location"), status: choice(FormStatus, "Status") });
export type CompleteFormInput = Yup.InferType<typeof completeFormSchema>;
export type ProgressInput = Yup.InferType<typeof progressSchema>;

const MAX_FILES = 10;
// A patient may still change a form in these states.
const isOpen = (status: FormStatus): boolean => status === "SENT" || status === "NEEDS_CORRECTION";
const LINK_DAYS = 14;
const publicSelect = {
  id: true, kind: true, name: true, body: true, fields: true, translations: true, status: true, completedAt: true, answers: true, savedAt: true, correctionNote: true, documents: { where: { archivedAt: null }, select: { id: true, fileName: true } },
  patient: { select: { firstName: true } }, organization: { select: { name: true, brandColor: true, labels: true } },
} as const satisfies Prisma.PatientFormSelect;

type StoredAnswers = { status: FormStatus; fields: Prisma.JsonValue; answers: Prisma.JsonValue };

// Lists the required questions that still have no answer.
const findMissing = ({ status, fields, answers }: StoredAnswers): string[] => {
  if (!isOpen(status)) return [];
  const given = (answers ?? {}) as Record<string, unknown>;
  const isEmpty = (value: unknown): boolean => value === undefined || value === null || value === "" || value === false || (Array.isArray(value) && !value.length);
  return visibleFields(fields as FormField[], given).filter((field) => field.required && isEmpty(given[field.key])).map((field) => field.label);
};

const staffSelect = { id: true, kind: true, name: true, status: true, completedAt: true, savedAt: true, correctionNote: true, createdAt: true, fields: true, answers: true } as const satisfies Prisma.PatientFormSelect;
const toStaffRow = <T extends StoredAnswers>({ fields, answers, ...row }: T) => ({ ...row, missing: findMissing({ status: row.status, fields, answers }) });

export const listForms = async (auth: AuthContext, patientId: string) => {
  await getPatient(auth, patientId);
  return (await prisma.patientForm.findMany({ where: { patientId }, select: staffSelect, orderBy: { createdAt: "desc" } })).map(toStaffRow);
};

// Shows staff which forms are complete, unfinished or sent back.
export const listIntake = async (auth: AuthContext, query: Yup.InferType<typeof intakeQuerySchema>) => {
  const where: Prisma.PatientFormWhereInput = { organizationId: auth.organizationId, status: query.status ?? { not: "CANCELLED" }, patient: { ...patientScope(auth, query.locationId), AND: [openRecords(auth)] } };
  const [items, total] = await Promise.all([
    prisma.patientForm.findMany({ where, select: { ...staffSelect, patient: { select: { id: true, firstName: true, lastName: true, patientNumber: true } } }, orderBy: { createdAt: "desc" }, ...toSkipTake(query) }),
    prisma.patientForm.count({ where }),
  ]);
  return toPage(items.map(toStaffRow), total, query);
};

export const getForm = async (auth: AuthContext, id: string) => {
  const form = await prisma.patientForm.findFirst({ where: { id, organizationId: auth.organizationId }, omit: { organizationId: true } });
  if (!form) throw notFound("Form");
  await getPatient(auth, form.patientId);
  await writeAudit(prisma, auth, "form.viewed", "Patient", form.patientId, { formId: id });
  return form;
};

// Offers the clinic's own insurers as choices, so the answer can be saved without retyping.
const withInsurers = async (organizationId: string, fields: FormField[]): Promise<FormField[]> => {
  if (!fields.some((field) => field.savesTo === "insurer")) return fields;
  const insurers = await prisma.insurer.findMany({ where: { organizationId, isActive: true }, select: { name: true }, orderBy: { name: "asc" } });
  return fields.map((field): FormField => (field.savesTo === "insurer" && insurers.length ? { ...field, type: "select", options: [...insurers.map((item) => item.name), "Other"] } : field));
};

const announceForm = async (organizationId: string, patientId: string, name: string, link: string, note?: string): Promise<string | null> => {
  const patient = await prisma.patient.findUniqueOrThrow({ where: { id: patientId }, include: { organization: { select: { name: true } } } });
  const request = note ? `Please correct "${name}": ${note}` : `Please fill in "${name}" before your visit`;
  return messagePatient(organizationId, patient, { kind: "form", subject: `${patient.organization.name}: ${name}`, body: `Hello ${patient.firstName},\n\n${request}\n${link}\n\n${patient.organization.name}` });
};

type SentForm = { id: string; link: string; messageId: string | null };

// Gives a patient a form, filled with what is already known. The link also works on a tablet at the front desk.
export const sendForm = async (auth: AuthContext, patientId: string, input: Yup.InferType<typeof sendFormSchema>, appointmentId?: string): Promise<SentForm> => {
  await getActivePatient(auth, patientId, prisma, Boolean(appointmentId));
  const template = await prisma.formTemplate.findFirst({ where: { id: input.templateId, organizationId: auth.organizationId, isActive: true } });
  if (!template) throw invalid("Choose a listed form.", { templateId: "Choose a listed form" });
  const { name, kind, body, version } = template;
  const fields = await withInsurers(auth.organizationId, template.fields as FormField[]);
  const answers = kind === "INTAKE" ? ((await prefillAnswers(prisma, patientId, fields)) as Prisma.InputJsonObject) : {};
  const form = await prisma.patientForm.create({
    data: { organizationId: auth.organizationId, patientId, templateId: template.id, templateVersion: version, appointmentId, name, kind, body, fields, translations: reviewedOnly(template), answers: Object.keys(answers).length ? answers : undefined, sentById: auth.userId },
  });
  const link = await createAccessLink(prisma, auth.organizationId, "FORM", form.id, LINK_DAYS);
  await writeAudit(prisma, auth, "form.sent", "Patient", patientId, { formId: form.id });
  return { id: form.id, link, messageId: input.sendMessage ? await announceForm(auth.organizationId, patientId, name, link) : null };
};

// Sends the forms of a visit type after booking. Forms that are open or were just completed are not sent again.
export const sendVisitForms = async (auth: AuthContext, patientId: string, visitTypeId: string, appointmentId: string): Promise<void> => {
  const { forms, organization } = await prisma.visitType.findUniqueOrThrow({ where: { id: visitTypeId }, select: { organization: { select: { modulesOff: true } }, forms: { where: { isActive: true }, select: { id: true, version: true } } } });
  if (readModulesOff(organization.modulesOff).includes("intake")) return;
  for (const { id: templateId, version } of forms) {
    const recent = { status: "COMPLETED" as const, templateVersion: version, completedAt: { gt: new Date(Date.now() - 30 * DAY) } };
    if (await prisma.patientForm.count({ where: { patientId, templateId, OR: [{ status: { in: ["SENT", "NEEDS_CORRECTION"] } }, recent] } })) continue;
    await sendForm(auth, patientId, { templateId, sendMessage: true }, appointmentId);
  }
};

// Returns a completed form to the patient with a note about what to correct.
export const requestCorrection = async (auth: AuthContext, id: string, note: string): Promise<SentForm> => {
  const form = await prisma.patientForm.findFirst({ where: { id, organizationId: auth.organizationId }, select: { patientId: true, name: true, kind: true } });
  if (!form) throw notFound("Form");
  await getActivePatient(auth, form.patientId);
  if (form.kind === "CONSENT") throw conflict("A signed consent cannot be changed. Send a new one instead.");
  const changed = await prisma.patientForm.updateMany({ where: { id, status: "COMPLETED" }, data: { status: "NEEDS_CORRECTION", correctionNote: note } });
  if (!changed.count) throw conflict("Only a completed form can be sent back.");
  const link = await createAccessLink(prisma, auth.organizationId, "FORM", id, LINK_DAYS);
  await writeAudit(prisma, auth, "form.sent_back", "Patient", form.patientId, { formId: id });
  return { id, link, messageId: await announceForm(auth.organizationId, form.patientId, form.name, link, note) };
};

export const cancelForm = async (auth: AuthContext, id: string): Promise<void> => {
  const form = await getForm(auth, id);
  const changed = await prisma.patientForm.updateMany({ where: { id, status: { in: ["SENT", "NEEDS_CORRECTION"] } }, data: { status: "CANCELLED" } });
  if (!changed.count) throw conflict("A completed form stays on record.");
  await writeAudit(prisma, auth, "form.cancelled", "Patient", form.patientId, { formId: id });
};

const loadPublicForm = async (id: string) => {
  const form = await prisma.patientForm.findUnique({ where: { id }, select: publicSelect });
  if (!form || form.status === "CANCELLED") throw notFound("Form");
  return hideFinished(form);
};

// A finished form no longer shows its answers behind the link.
const hideFinished = <T extends { status: FormStatus; answers: unknown; documents: unknown[] }>(form: T): T => (isOpen(form.status) ? form : { ...form, answers: null, documents: [] });

const assertOn = async (organizationId: string): Promise<void> => {
  const { modulesOff } = await prisma.organization.findUniqueOrThrow({ where: { id: organizationId }, select: { modulesOff: true } });
  if (readModulesOff(modulesOff).includes("intake")) throw conflict("Online forms are closed. Please contact the clinic.");
};

const formIdOf = async (token: string | undefined): Promise<string> => {
  const link = await openAccessLink(prisma, "FORM", token);
  await assertOn(link.organizationId);
  return link.referenceId;
};

export const openForm = async (token: string | undefined) => loadPublicForm(await formIdOf(token));

const loadOpenForm = async (id: string) => {
  const form = await prisma.patientForm.findUnique({ where: { id } });
  if (!form || !isOpen(form.status)) throw conflict("This form was already completed or withdrawn.");
  return form;
};

// Keeps only answers to known questions, in simple shapes and safe sizes.
const cleanProgress = (fields: FormField[], answers: Record<string, unknown>): Prisma.InputJsonObject =>
  Object.fromEntries(fields.flatMap(({ key }): [string, Prisma.InputJsonValue][] => {
    const value = answers[key];
    if (typeof value === "string") return [[key, value.slice(0, 5000)]];
    if (typeof value === "number" || typeof value === "boolean") return [[key, value]];
    return Array.isArray(value) ? [[key, value.filter((item): item is string => typeof item === "string").slice(0, 60).map((item) => item.slice(0, 80))]] : [];
  }));

// Stores unfinished answers, so the patient can continue later.
export const saveProgress = async (id: string, input: ProgressInput): Promise<void> => {
  const form = await loadOpenForm(id);
  await prisma.patientForm.updateMany({ where: { id, status: form.status }, data: { answers: cleanProgress(form.fields as FormField[], input.answers as Record<string, unknown>), savedAt: new Date() } });
};

// Stores a file such as an insurance card for one question of the form.
export const addFormFile = async (id: string, key: string, file: UploadedDocument | undefined) => {
  const form = await loadOpenForm(id);
  const field = (form.fields as FormField[]).find((item) => item.key === key && item.type === "file");
  if (!field) throw notFound("Question");
  if ((await prisma.patientDocument.count({ where: { patientFormId: id } })) >= MAX_FILES) throw conflict("This form already has many files. Please contact the clinic.");
  return storeDocument({ organizationId: form.organizationId, userId: "" }, form.patientId, file, { patientFormId: id, category: field.savesTo ? FILE_CATEGORIES[field.savesTo] : undefined });
};

const assertOwnFiles = async (id: string, fields: FormField[], answers: Record<string, unknown>): Promise<void> => {
  const given = fields.filter((field) => field.type === "file" && answers[field.key]).map((field) => String(answers[field.key]));
  if (given.length && (await prisma.patientDocument.count({ where: { id: { in: given }, patientFormId: id } })) !== new Set(given).size) throw invalid("Please add your files again.");
};

// Tells the sender, or the front desk when the form was sent automatically.
const announceCompleted = async (tx: Prisma.TransactionClient, form: { organizationId: string; sentById: string; patientId: string; name: string }, hasProblems: boolean): Promise<void> => {
  const { locationId } = await tx.patient.findUniqueOrThrow({ where: { id: form.patientId }, select: { locationId: true } });
  const readers = form.sentById ? [form.sentById] : await findRecipients(tx, form.organizationId, locationId, "patients.create", "");
  const text = `A patient completed "${form.name}".${hasProblems ? " Some answers need a check before they can be saved." : ""}`;
  for (const userId of readers) await createNotification(tx, userId, "SYSTEM", "Form completed", text, `/patients/${form.patientId}`);
};

// Saves the patient's answers and signature once, and copies them into the record.
export const completeForm = async (id: string, input: CompleteFormInput, ip?: string): Promise<void> => {
  const form = await loadOpenForm(id);
  if (form.kind === "CONSENT" && !(input.signerName && input.signature)) throw invalid("Please check the highlighted fields.", { signerName: input.signerName ? "" : "Full name is required", signature: input.signature ? "" : "Sign in the box" });
  const fields = form.fields as FormField[];
  const answers = (await validateInput(buildAnswersSchema(fields, input.answers), input.answers)) as Record<string, unknown>;
  await assertOwnFiles(id, fields, answers);
  await inTransaction(async (tx) => {
    const saved = await tx.patientForm.updateMany({
      where: { id, status: form.status },
      data: { status: "COMPLETED", answers: answers as Prisma.InputJsonObject, correctionNote: null, signerName: input.signerName, signature: input.signature || null, signerIp: ip?.slice(0, 64), completedAt: new Date() },
    });
    if (!saved.count) throw conflict("This form was already completed.");
    const problems = form.kind === "INTAKE" ? await applyAnswers(tx, { ...form, fields }, answers) : [];
    if (form.kind === "INTAKE") await patientChanged(tx, systemAuth(form.organizationId, "UTC"), form.patientId);
    await announceCompleted(tx, form, problems.length > 0);
    await writeAudit(tx, { organizationId: form.organizationId, userId: null }, "form.completed", "Patient", form.patientId, { formId: id, toCheck: problems });
  });
};

export const completeByLink = async (token: string | undefined, input: CompleteFormInput, ip?: string): Promise<void> => completeForm(await formIdOf(token), input, ip);
export const saveProgressByLink = async (token: string | undefined, input: ProgressInput): Promise<void> => saveProgress(await formIdOf(token), input);
export const uploadByLink = async (token: string | undefined, key: string, file: UploadedDocument | undefined) => addFormFile(await formIdOf(token), key, file);

export const listOpenForms = async (patientIds: string[]) =>
  (await prisma.patientForm.findMany({ where: { patientId: { in: patientIds }, status: { not: "CANCELLED" } }, select: { ...publicSelect, patientId: true }, orderBy: { createdAt: "desc" } })).map(hideFinished);
