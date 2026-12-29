import { randomInt } from "node:crypto";
import type { Response } from "express";
import * as Yup from "yup";
import type { AuthContext } from "../../common/auth-context.js";
import { writeAudit } from "../../common/audit.js";
import { sha256 } from "../../common/crypto.js";
import { conflict, invalid, notFound, unauthorized } from "../../common/errors.js";
import { inTransaction, prisma } from "../../database/prisma.js";
import { Prisma } from "../../generated/prisma/client.js";
import { AppointmentMode } from "../../generated/prisma/enums.js";
import { queueMail, queueText } from "../../queues/queue.js";
import { choice, optionalText, requiredId, requiredInstant, requiredText } from "../../validators/fields.js";
import { positiveMoney } from "../billing/billing.schemas.js";
import { findConnection } from "../connections/connections.operations.js";
import { completeForm, listOpenForms, type CompleteFormInput } from "../forms/forms.operations.js";
import { videoLink } from "../messages/appointment-messages.js";
import { createNotification, findRecipients } from "../notifications/notifications.repository.js";
import { startCheckout } from "../payments-online/checkout.operations.js";
import { getActivePatient } from "../patients/patients.operations.js";
import { bookOnline, cancelAsPatient, findBookableClinic } from "../public/public.operations.js";
import { findPatientsByContact, openPortalSession, type PortalContext } from "./portal-session.js";

const contact = Yup.string().trim().lowercase().max(190).matches(/^([^\s@]+@[^\s@]+\.[^\s@]+|\+?[0-9 ()-]{9,20})$/, "Enter an email address or phone number").required("Email or phone is required");
export const codeSchema = Yup.object({ clinic: requiredText("Clinic", 80), contact });
export const loginSchema = codeSchema.shape({ code: Yup.string().trim().matches(/^\d{6}$/, "Enter the 6 digits").required("Code is required") });
export const portalBookingSchema = Yup.object({ patientId: requiredId("Patient"), doctorId: requiredId("Doctor"), locationId: requiredId("Location"), startsAt: requiredInstant("Time"), mode: choice(AppointmentMode, "Visit type").default("IN_PERSON"), reason: optionalText("Reason", 255) });
export const transferSchema = Yup.object({ amount: positiveMoney, reference: requiredText("Transaction number", 100) });

const CODE_MINUTES = 10;
const MAX_ATTEMPTS = 5;
const MAX_CODES_PER_HOUR = 5;
// One number always looks the same, however it was typed.
const normalize = (value: string): string => (value.includes("@") ? value : value.replace(/\D/g, "").slice(-10));
const hashCode = (accountId: string, code: string): string => sha256(`${accountId}:${code}`);

// Sends a sign-in code to a registered contact. Unknown contacts get the same answer.
export const sendCode = async (input: Yup.InferType<typeof codeSchema>): Promise<void> => {
  const clinic = await prisma.organization.findUnique({ where: { slug: input.clinic }, select: { id: true, name: true, status: true } });
  if (!clinic || clinic.status === "SUSPENDED") return;
  if (!(await findPatientsByContact(clinic.id, input.contact)).length) return;
  const key = normalize(input.contact);
  const account = await prisma.patientAccount.upsert({ where: { organizationId_contact: { organizationId: clinic.id, contact: key } }, create: { organizationId: clinic.id, contact: key }, update: {} });
  // A few codes an hour for each person, from any address. This stops guessing and message floods.
  const isNewHour = !account.codesSince || Date.now() - account.codesSince.getTime() > 3_600_000;
  if (!isNewHour && account.codesSent >= MAX_CODES_PER_HOUR) return;
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await prisma.patientAccount.update({ where: { id: account.id }, data: { codeHash: hashCode(account.id, code), codeExpiresAt: new Date(Date.now() + CODE_MINUTES * 60_000), codeAttempts: 0, codesSent: isNewHour ? 1 : { increment: 1 }, codesSince: isNewHour ? new Date() : undefined } });
  const text = `${code} is your ${clinic.name} sign-in code. It works for ${CODE_MINUTES} minutes. Never share it with anyone.`;
  if (key.includes("@")) await queueMail({ to: key, subject: "Your sign-in code", text });
  else await queueText({ organizationId: clinic.id, to: input.contact, text });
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
  const [clinic, patients, stripe] = await Promise.all([
    prisma.organization.findUniqueOrThrow({ where: { id: portal.organizationId }, select: { name: true, slug: true, brandColor: true, currency: true, onlineBookingOn: true, videoBaseUrl: true, transferDetails: true, phone: true } }),
    prisma.patient.findMany({ where: { id: { in: portal.patientIds } }, select: { id: true, firstName: true, lastName: true, patientNumber: true, dateOfBirth: true }, orderBy: { dateOfBirth: "asc" } }), findConnection(portal.organizationId, "STRIPE"),
  ]);
  const { videoBaseUrl, ...rest } = clinic;
  return { clinic: { ...rest, hasVideo: Boolean(videoBaseUrl), canPayByCard: Boolean(stripe) }, patients };
};

const doctorName = { select: { user: { select: { firstName: true, lastName: true } } } } as const;
const mine = (portal: PortalContext) => ({ patientId: { in: portal.patientIds } });

export const listAppointments = async (portal: PortalContext) => {
  const { videoBaseUrl } = await prisma.organization.findUniqueOrThrow({ where: { id: portal.organizationId }, select: { videoBaseUrl: true } });
  const rows = await prisma.appointment.findMany({ where: mine(portal), orderBy: { startsAt: "desc" }, take: 100, select: { id: true, patientId: true, status: true, startsAt: true, mode: true, videoRoom: true, doctor: doctorName, location: { select: { name: true, address: true, timezone: true } } } });
  return rows.map(({ videoRoom, doctor, ...row }) => ({ ...row, doctor: doctor.user, videoLink: ["SCHEDULED", "CHECKED_IN", "IN_PROGRESS"].includes(row.status) ? videoLink(videoBaseUrl, videoRoom) : null }));
};

const assertMine = (portal: PortalContext, patientId: string): void => {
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

// Loads medicines, reviewed lab results, exercises and vaccinations in one request.
export const getHealth = async (portal: PortalContext) => {
  const [prescriptions, labs, exercisePlans, vaccinations] = await Promise.all([
    prisma.prescription.findMany({ where: { ...mine(portal), status: "ACTIVE" }, select: { id: true, patientId: true, createdAt: true, notes: true, doctor: doctorName, items: { omit: { prescriptionId: true } } }, orderBy: { createdAt: "desc" }, take: 50 }),
    prisma.labOrder.findMany({ where: { ...mine(portal), status: "COMPLETED", reviewedAt: { not: null } }, select: { id: true, patientId: true, orderNumber: true, createdAt: true, items: { select: { id: true, name: true, value: true, unit: true, low: true, high: true, flag: true } } }, orderBy: { createdAt: "desc" }, take: 50 }),
    prisma.exercisePlan.findMany({ where: { ...mine(portal), endedAt: null }, select: { id: true, patientId: true, title: true, items: true }, orderBy: { createdAt: "desc" } }),
    prisma.vaccination.findMany({ where: mine(portal), omit: { recordedById: true }, orderBy: { givenOn: "desc" } }),
  ]);
  return { prescriptions: prescriptions.map(({ doctor, ...row }) => ({ ...row, doctor: doctor.user })), labs, exercisePlans, vaccinations };
};

export const listInvoices = (portal: PortalContext) =>
  prisma.invoice.findMany({
    where: { ...mine(portal), status: { not: "VOID" } }, orderBy: { createdAt: "desc" }, take: 100,
    select: { id: true, patientId: true, invoiceNumber: true, status: true, total: true, paid: true, balance: true, createdAt: true, items: { select: { id: true, description: true, quantity: true, total: true } }, installments: { orderBy: { dueOn: "asc" }, select: { id: true, dueOn: true, amount: true } }, transferClaims: { select: { id: true, amount: true, status: true, reference: true } } },
  });

const findOpenInvoice = async (portal: PortalContext, id: string) => {
  const invoice = await prisma.invoice.findFirst({ where: { id, ...mine(portal), status: { in: ["ISSUED", "PARTIALLY_PAID"] } } });
  if (!invoice) throw notFound("Open invoice");
  return invoice;
};

export const payByCard = async (portal: PortalContext, id: string) => {
  await findOpenInvoice(portal, id);
  return startCheckout(portal.organizationId, id);
};

// Tells the clinic about a JazzCash, Easypaisa or bank transfer. It counts only after staff confirm it.
export const reportTransfer = async (portal: PortalContext, id: string, input: Yup.InferType<typeof transferSchema>): Promise<void> => {
  const invoice = await findOpenInvoice(portal, id);
  if (new Prisma.Decimal(input.amount).greaterThan(invoice.balance)) throw invalid("This is more than the open balance.", { amount: `At most ${invoice.balance.toFixed(2)}` });
  await inTransaction(async (tx) => {
    await tx.transferClaim.create({ data: { ...input, organizationId: portal.organizationId, invoiceId: id } });
    for (const userId of await findRecipients(tx, portal.organizationId, invoice.locationId, "billing.update", "")) await createNotification(tx, userId, "PAYMENT", "Transfer to check", `A patient reported a transfer for ${invoice.invoiceNumber}.`, `/billing/${id}`);
    await writeAudit(tx, { organizationId: portal.organizationId, userId: null }, "transfer.reported", "Invoice", id);
  }).catch((error: unknown) => {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") throw conflict("This transaction number was already used.", { reference: "Already used" });
    throw error;
  });
};

export const listForms = (portal: PortalContext) => listOpenForms(portal.patientIds);

export const fillForm = async (portal: PortalContext, id: string, input: CompleteFormInput, ip: string): Promise<void> => {
  if (!(await prisma.patientForm.count({ where: { id, ...mine(portal) } }))) throw notFound("Form");
  await completeForm(id, input, ip);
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
