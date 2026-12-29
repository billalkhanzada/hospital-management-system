import { randomInt } from "node:crypto";
import type { Response } from "express";
import * as Yup from "yup";
import type { AuthContext } from "../../common/auth-context.js";
import { writeAudit } from "../../common/audit.js";
import { sha256 } from "../../common/crypto.js";
import { invalid, notFound, unauthorized } from "../../common/errors.js";
import { readStored } from "../../common/files.js";
import { inTransaction, prisma } from "../../database/prisma.js";
import { queueMail } from "../../queues/queue.js";
import { optionalId, optionalText, requiredId, requiredInstant, requiredText } from "../../validators/fields.js";
import { addFormFile, completeForm, listOpenForms, saveProgress, type CompleteFormInput, type ProgressInput } from "../forms/forms.operations.js";
import type { UploadedDocument } from "../patients/documents.operations.js";
import { getActivePatient } from "../patients/patients.operations.js";
import { bookOnline, cancelAsPatient, findBookableClinic } from "../public/public.operations.js";
import { findPatientsByContact, openPortalSession, type PortalContext } from "./portal-session.js";

const contact = Yup.string().trim().lowercase().max(190).matches(/^([^\s@]+@[^\s@]+\.[^\s@]+|\+?[0-9 ()-]{9,20})$/, "Enter an email address or phone number").required("Email or phone is required");
export const codeSchema = Yup.object({ clinic: requiredText("Clinic", 80), contact });
export const loginSchema = codeSchema.shape({ code: Yup.string().trim().matches(/^\d{6}$/, "Enter the 6 digits").required("Code is required") });
export const portalBookingSchema = Yup.object({ patientId: requiredId("Patient"), doctorId: requiredId("Doctor"), locationId: requiredId("Location"), startsAt: requiredInstant("Time"), visitTypeId: optionalId("Visit type"), reason: optionalText("Reason", 255) });

const CODE_MINUTES = 10;
const STAFF_CODE_HOURS = 24;
const MAX_ATTEMPTS = 5;
const MAX_CODES_PER_HOUR = 5;
// One number always looks the same, however it was typed.
const normalize = (value: string): string => (value.includes("@") ? value : value.replace(/\D/g, "").slice(-10));
const hashCode = (accountId: string, code: string): string => sha256(`${accountId}:${code}`);

const createCode = (): string => String(randomInt(0, 1_000_000)).padStart(6, "0");

// Emails a sign-in code to a registered address. Unknown contacts get the same answer.
// Codes for phone numbers come from staff, who send them by WhatsApp.
export const sendCode = async (input: Yup.InferType<typeof codeSchema>): Promise<void> => {
  if (!input.contact.includes("@")) return;
  const clinic = await prisma.organization.findUnique({ where: { slug: input.clinic }, select: { id: true, name: true, status: true } });
  if (!clinic || clinic.status === "SUSPENDED") return;
  if (!(await findPatientsByContact(clinic.id, input.contact)).length) return;
  const key = normalize(input.contact);
  const account = await prisma.patientAccount.upsert({ where: { organizationId_contact: { organizationId: clinic.id, contact: key } }, create: { organizationId: clinic.id, contact: key }, update: {} });
  // A few codes an hour for each person, from any address. This stops guessing and message floods.
  const isNewHour = !account.codesSince || Date.now() - account.codesSince.getTime() > 3_600_000;
  if (!isNewHour && account.codesSent >= MAX_CODES_PER_HOUR) return;
  const code = createCode();
  await prisma.patientAccount.update({ where: { id: account.id }, data: { codeHash: hashCode(account.id, code), codeExpiresAt: new Date(Date.now() + CODE_MINUTES * 60_000), codeAttempts: 0, codesSent: isNewHour ? 1 : { increment: 1 }, codesSince: isNewHour ? new Date() : undefined } });
  const text = `${code} is your ${clinic.name} sign-in code. It works for ${CODE_MINUTES} minutes. Never share it with anyone.`;
  await queueMail({ to: key, subject: "Your sign-in code", text });
};

// Creates a code for the patient's phone number. It is shown to staff once.
export const createStaffCode = async (auth: AuthContext, patientId: string): Promise<{ code: string; hours: number }> => {
  const patient = await getActivePatient(auth, patientId);
  const contact = normalize(patient.phone);
  const account = await prisma.patientAccount.upsert({ where: { organizationId_contact: { organizationId: auth.organizationId, contact } }, create: { organizationId: auth.organizationId, contact }, update: {} });
  const code = createCode();
  await prisma.patientAccount.update({ where: { id: account.id }, data: { codeHash: hashCode(account.id, code), codeExpiresAt: new Date(Date.now() + STAFF_CODE_HOURS * 3_600_000), codeAttempts: 0 } });
  await writeAudit(prisma, auth, "portal.code_created", "Patient", patientId);
  return { code, hours: STAFF_CODE_HOURS };
};

// Exchanges a code for a session. Each code works once and allows five tries.
export const signIn = async (input: Yup.InferType<typeof loginSchema>, response: Response): Promise<void> => {
  const failed = unauthorized("The code is not correct or has expired.");
  const account = await prisma.patientAccount.findFirst({ where: { contact: normalize(input.contact), organization: { slug: input.clinic } } });
  if (!account) throw failed;
  const counted = await prisma.patientAccount.updateMany({ where: { id: account.id, codeAttempts: { lt: MAX_ATTEMPTS }, codeExpiresAt: { gt: new Date() } }, data: { codeAttempts: { increment: 1 } } });
  if (!counted.count) throw failed;
  const used = await prisma.patientAccount.updateMany({ where: { id: account.id, codeHash: hashCode(account.id, input.code) }, data: { codeHash: null, codeExpiresAt: null, lastLoginAt: new Date() } });
  if (!used.count) throw failed;
  await writeAudit(prisma, { organizationId: account.organizationId, userId: null }, "portal.login", "PatientAccount", account.id);
  await openPortalSession(response, account.id);
};

export const getPortalHome = async (portal: PortalContext) => {
  const [clinic, patients] = await Promise.all([
    prisma.organization.findUniqueOrThrow({ where: { id: portal.organizationId }, select: { labels: true, name: true, slug: true, brandColor: true, onlineBookingOn: true, phone: true } }),
    prisma.patient.findMany({ where: { id: { in: portal.patientIds } }, select: { id: true, firstName: true, lastName: true, patientNumber: true, dateOfBirth: true }, orderBy: { dateOfBirth: "asc" } }),
  ]);
  return { clinic, patients };
};

const doctorName = { select: { user: { select: { firstName: true, lastName: true } } } } as const;
const mine = (portal: PortalContext) => ({ patientId: { in: portal.patientIds } });

export const listAppointments = async (portal: PortalContext) => {
  const rows = await prisma.appointment.findMany({ where: mine(portal), orderBy: { startsAt: "desc" }, take: 100, select: { id: true, patientId: true, status: true, startsAt: true, doctor: doctorName, location: { select: { name: true, address: true, timezone: true } } } });
  return rows.map(({ doctor, ...row }) => ({ ...row, doctor: doctor.user }));
};

export const assertMine = (portal: PortalContext, patientId: string): void => {
  if (!portal.patientIds.includes(patientId)) throw notFound("Patient");
};

export const book = async (portal: PortalContext, input: Yup.InferType<typeof portalBookingSchema>): Promise<{ id: string }> => {
  assertMine(portal, input.patientId);
  const { slug } = await prisma.organization.findUniqueOrThrow({ where: { id: portal.organizationId }, select: { slug: true } });
  const { patientId, ...visit } = input;
  return bookOnline(await findBookableClinic(slug), patientId, visit, "PORTAL");
};

export const cancel = async (portal: PortalContext, id: string): Promise<void> => {
  if (!(await prisma.appointment.count({ where: { id, ...mine(portal) } }))) throw notFound("Appointment");
  await cancelAsPatient(portal.organizationId, id);
};

// A result stays hidden until a doctor has reviewed it.
const myDocuments = (portal: PortalContext) => ({ ...mine(portal), archivedAt: null, OR: [{ careOrder: null }, { careOrder: { status: "REVIEWED" as const } }] });

export const listDocuments = (portal: PortalContext) =>
  prisma.patientDocument.findMany({ where: myDocuments(portal), select: { id: true, patientId: true, fileName: true, size: true, category: true, createdAt: true }, orderBy: { createdAt: "desc" }, take: 200 });

// Opens one of the patient's own files and records that they read it.
export const openDocument = async (portal: PortalContext, id: string) => {
  const document = await prisma.patientDocument.findFirst({ where: { id, ...myDocuments(portal) } });
  if (!document) throw notFound("Document");
  await writeAudit(prisma, { organizationId: portal.organizationId, userId: null }, "portal.document_opened", "Patient", document.patientId, { documentId: id });
  return { content: await readStored(document.storedName), fileName: document.fileName, mimeType: document.mimeType };
};

export const listForms = (portal: PortalContext) => listOpenForms(portal.patientIds);

const assertMyForm = async (portal: PortalContext, id: string): Promise<void> => {
  if (!(await prisma.patientForm.count({ where: { id, ...mine(portal) } }))) throw notFound("Form");
};

export const fillForm = async (portal: PortalContext, id: string, input: CompleteFormInput, ip: string): Promise<void> => {
  await assertMyForm(portal, id);
  await completeForm(id, input, ip);
};

export const saveFormProgress = async (portal: PortalContext, id: string, input: ProgressInput): Promise<void> => {
  await assertMyForm(portal, id);
  await saveProgress(id, input);
};

export const uploadFormFile = async (portal: PortalContext, id: string, key: string, file: UploadedDocument | undefined) => {
  await assertMyForm(portal, id);
  return addFormFile(id, key, file);
};

// Shows who shares one login, for the patient page used by staff.
export const listFamily = async (auth: AuthContext, patientId: string) => {
  const patient = await getActivePatient(auth, patientId);
  const contacts = [patient.email?.toLowerCase(), patient.phone].filter((value): value is string => Boolean(value));
  const accounts = await prisma.patientAccount.findMany({ where: { organizationId: auth.organizationId, OR: [{ contact: { in: contacts.map(normalize) } }, { members: { some: { patientId } } }] }, select: { id: true, contact: true, lastLoginAt: true, members: { select: { patientId: true } } } });
  const related = new Set((await Promise.all([...contacts, ...accounts.map((account) => account.contact)].map((value) => findPatientsByContact(auth.organizationId, value)))).flat());
  accounts.flatMap((account) => account.members).forEach((member) => related.add(member.patientId));
  const members = await prisma.patient.findMany({ where: { id: { in: [...related].filter((id) => id !== patientId) } }, select: { id: true, firstName: true, lastName: true, patientNumber: true, phone: true } });
  return { members, linkedIds: accounts.flatMap((account) => account.members.map((member) => member.patientId)), lastLoginAt: accounts.map((account) => account.lastLoginAt).sort().at(-1) ?? null };
};

// Lets this patient's login also open a relative's record.
export const linkRelative = async (auth: AuthContext, patientId: string, relativeId: string): Promise<void> => {
  if (patientId === relativeId) throw invalid("Choose another person.", { relativeId: "Choose another person" });
  const patient = await getActivePatient(auth, patientId);
  await getActivePatient(auth, relativeId);
  const contacts = [...new Set([patient.email?.toLowerCase(), patient.phone].filter((value): value is string => Boolean(value)).map(normalize))];
  await inTransaction(async (tx) => {
    for (const value of contacts) {
      const account = await tx.patientAccount.upsert({ where: { organizationId_contact: { organizationId: auth.organizationId, contact: value } }, create: { organizationId: auth.organizationId, contact: value }, update: {} });
      await tx.patientAccountMember.upsert({ where: { accountId_patientId: { accountId: account.id, patientId: relativeId } }, create: { accountId: account.id, patientId: relativeId }, update: {} });
    }
    await writeAudit(tx, auth, "portal.relative_linked", "Patient", patientId, { relativeId });
  });
};

export const unlinkRelative = async (auth: AuthContext, patientId: string, relativeId: string): Promise<void> => {
  const patient = await getActivePatient(auth, patientId);
  const contacts = [patient.email?.toLowerCase(), patient.phone].filter((value): value is string => Boolean(value)).map(normalize);
  await prisma.patientAccountMember.deleteMany({ where: { patientId: relativeId, account: { organizationId: auth.organizationId, contact: { in: contacts } } } });
  await writeAudit(prisma, auth, "portal.relative_unlinked", "Patient", patientId, { relativeId });
};
