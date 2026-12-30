import type { AuthContext } from "../../common/auth-context.js";
import { writeAudit } from "../../common/audit.js";
import { notFound } from "../../common/errors.js";
import { toPage, toSkipTake } from "../../common/pagination.js";
import { prisma } from "../../database/prisma.js";
import type { MessageChannel, MessageStatus } from "../../generated/prisma/enums.js";
import { sendMail } from "../../queues/mail.js";
import { queueMessage } from "../../queues/queue.js";
import { patientScope } from "../patients/patients.repository.js";

export type Recipient = { id: string; firstName: string; phone: string; email: string | null; messageChannel: MessageChannel };
export const recipientSelect = { id: true, firstName: true, phone: true, email: true, messageChannel: true } as const;
type Content = { kind: string; subject: string; body: string; appointmentId?: string };

const PLAIN: Record<string, [string, string]> = {
  confirmation: ["Your appointment is booked.", "آپ کی اپائنٹمنٹ بک ہو گئی ہے۔"], reminder: ["You have an appointment soon.", "آپ کی اپائنٹمنٹ قریب ہے۔"], cancellation: ["Your appointment was cancelled.", "آپ کی اپائنٹمنٹ منسوخ ہو گئی ہے۔"], moved: ["Your appointment has a new time.", "آپ کی اپائنٹمنٹ کا وقت بدل گیا ہے۔"],
  form: ["There is a form for you to fill in.", "آپ کے لیے ایک فارم ہے۔"], waitlist: ["A time is free. It goes to the first person who books.", "ایک وقت خالی ہوا ہے۔ جو پہلے بک کرے گا اسے ملے گا۔"],
};
const PLAIN_OTHER: [string, string] = ["There is a message for you.", "آپ کے لیے ایک پیغام ہے۔"];

// Clinics can keep names, times, doctors and reasons out of emails and WhatsApp. The private link shows them instead.
const withoutDetails = async (organizationId: string, patientId: string, content: Content): Promise<Content> => {
  const clinic = await prisma.organization.findUniqueOrThrow({ where: { id: organizationId }, select: { name: true, phone: true, privateMessages: true } });
  if (!clinic.privateMessages) return content;
  const { language } = await prisma.patient.findUniqueOrThrow({ where: { id: patientId }, select: { language: true } });
  const text = (PLAIN[content.kind] ?? PLAIN_OTHER)[language === "UR" ? 1 : 0];
  const link = /https?:\/\/\S+/.exec(content.body)?.[0].replace(/[.,]+$/, "");
  return { ...content, subject: clinic.name, body: [text, link ?? clinic.phone, clinic.name].filter(Boolean).join("\n\n") };
};

// Prepares a message. Email goes out by itself; WhatsApp waits until staff send it by hand.
// Returns the id of a message that waits for staff.
export const messagePatient = async (organizationId: string, patient: Recipient, content: Content): Promise<string | null> => {
  if (patient.messageChannel === "NONE") return null;
  const isWhatsapp = patient.messageChannel === "WHATSAPP";
  const safe = await withoutDetails(organizationId, patient.id, content);
  const status: MessageStatus = isWhatsapp ? "TO_SEND" : patient.email ? "QUEUED" : "SKIPPED";
  const message = await prisma.message.create({
    data: {
      organizationId, patientId: patient.id, ...safe, channel: patient.messageChannel, recipient: (isWhatsapp ? patient.phone : patient.email) ?? "",
      status, error: status === "SKIPPED" ? "The patient has no email address." : null,
    },
    select: { id: true },
  });
  if (status === "QUEUED") await queueMessage(message.id);
  return isWhatsapp ? message.id : null;
};

// Sends one stored email.
export const deliverMessage = async (id: string): Promise<void> => {
  const message = await prisma.message.findFirst({ where: { id, channel: "EMAIL", status: { in: ["QUEUED", "FAILED"] } }, include: { organization: { select: { emailSender: true, replyTo: true, name: true, brandColor: true, logoStoredName: true, phone: true, address: true, city: true } } } });
  if (!message) return;
  try {
    await sendMail({ to: message.recipient, subject: message.subject, lines: message.body.split(/\n{2,}/), brand: message.organization, senderName: message.organization.emailSender, replyTo: message.organization.replyTo });
    await prisma.message.update({ where: { id }, data: { status: "SENT", sentAt: new Date(), error: null } });
  } catch (error) {
    await prisma.message.update({ where: { id }, data: { status: "FAILED", error: (error instanceof Error ? error.message : "Unknown error").slice(0, 255) } });
    throw error;
  }
};

// Records that a staff member opened this message in WhatsApp to send it.
export const markSent = async (auth: AuthContext, id: string): Promise<void> => {
  const message = await prisma.message.findFirst({ where: { id, organizationId: auth.organizationId, channel: "WHATSAPP", patient: patientScope(auth) }, select: { patientId: true } });
  if (!message) throw notFound("Message");
  const changed = await prisma.message.updateMany({ where: { id, status: { not: "SENT" } }, data: { status: "SENT", sentAt: new Date(), error: null } });
  if (changed.count) await writeAudit(prisma, auth, "message.sent_by_hand", "Patient", message.patientId, { messageId: id });
};

export type MessageQuery = { page: number; pageSize: number; patientId?: string | null; appointmentId?: string | null; status?: MessageStatus };

// Lists messages to patients the user may see.
export const listMessages = async (auth: AuthContext, query: MessageQuery) => {
  const where = { organizationId: auth.organizationId, patientId: query.patientId ?? undefined, appointmentId: query.appointmentId ?? undefined, status: query.status, patient: patientScope(auth) };
  const [items, total] = await Promise.all([
    prisma.message.findMany({ where, omit: { organizationId: true }, include: { patient: { select: { id: true, firstName: true, lastName: true, patientNumber: true } } }, orderBy: { createdAt: "desc" }, ...toSkipTake(query) }),
    prisma.message.count({ where }),
  ]);
  return toPage(items, total, query);
};
