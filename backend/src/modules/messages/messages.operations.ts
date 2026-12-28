import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import type { AuthContext } from "../../common/auth-context.js";
import { toPage, toSkipTake } from "../../common/pagination.js";
import { env } from "../../config/env.js";
import { prisma } from "../../database/prisma.js";
import type { MessageChannel } from "../../generated/prisma/enums.js";
import { sendMail } from "../../queues/mail.js";
import { queueMessage } from "../../queues/queue.js";
import { findConnection } from "../connections/connections.operations.js";
import type { TwilioConfig } from "../connections/connections.schemas.js";
import { patientScope } from "../patients/patients.repository.js";
import { sendTwilio } from "./twilio.js";

export type Recipient = { id: string; firstName: string; phone: string; email: string | null; messageChannel: MessageChannel };
export const recipientSelect = { id: true, firstName: true, phone: true, email: true, messageChannel: true } as const;
type Content = { kind: string; subject: string; body: string };

// Picks the channel the patient prefers, or email when that channel is not connected.
const chooseChannel = (patient: Recipient, twilio: TwilioConfig | null): { channel: MessageChannel; recipient: string } | null => {
  const isConnected = patient.messageChannel === "SMS" ? twilio?.smsFrom : patient.messageChannel === "WHATSAPP" ? twilio?.whatsappFrom : null;
  if (["SMS", "WHATSAPP"].includes(patient.messageChannel) && (isConnected || !env.isProduction)) return { channel: patient.messageChannel, recipient: patient.phone };
  return patient.email ? { channel: "EMAIL", recipient: patient.email } : null;
};

// Records a message and sends it in the background. Patients who chose "none" get nothing.
export const messagePatient = async (organizationId: string, patient: Recipient, content: Content): Promise<void> => {
  if (patient.messageChannel === "NONE") return;
  const target = chooseChannel(patient, await findConnection(organizationId, "TWILIO"));
  const message = await prisma.message.create({
    data: {
      organizationId, patientId: patient.id, ...content, channel: target?.channel ?? patient.messageChannel, recipient: target?.recipient ?? "",
      status: target ? "QUEUED" : "SKIPPED", error: target ? null : "The patient has no email address, and SMS or WhatsApp is not connected.",
    },
    select: { id: true },
  });
  if (target) await queueMessage(message.id);
};

const outbox = resolve("..", ".local", "messages");

// Saves a message as a file while no provider is connected in development.
const writeToOutbox = async (name: string, recipient: string, body: string): Promise<void> => {
  await mkdir(outbox, { recursive: true });
  await writeFile(join(outbox, `${Date.now()}-${name}.txt`), `To: ${recipient}\n\n${body}\n`);
};

export type DirectText = { organizationId: string; to: string; text: string };

// Sends a text without keeping a copy in the clinic's message list.
export const deliverText = async ({ organizationId, to, text }: DirectText): Promise<void> => {
  const twilio = await findConnection(organizationId, "TWILIO");
  if (twilio) return sendTwilio(twilio, { channel: twilio.smsFrom ? "SMS" : "WHATSAPP", to, text });
  if (env.isProduction) throw new Error("SMS and WhatsApp are not connected");
  await writeToOutbox(`CODE-${to.replace(/\D/g, "")}`, to, text);
};

// Sends one stored message. Development without Twilio writes a file instead.
export const deliverMessage = async (id: string): Promise<void> => {
  const message = await prisma.message.findFirst({ where: { id, status: { in: ["QUEUED", "FAILED"] } } });
  if (!message) return;
  try {
    const { channel, recipient, subject, body } = message;
    if (channel === "EMAIL") await sendMail({ to: recipient, subject, text: body });
    else {
      const twilio = await findConnection(message.organizationId, "TWILIO");
      if (twilio) await sendTwilio(twilio, { channel: channel as "SMS" | "WHATSAPP", to: recipient, text: body });
      else if (env.isProduction) throw new Error("SMS and WhatsApp are not connected");
      else await writeToOutbox(`${channel}-${id.slice(-8)}`, recipient, body);
    }
    await prisma.message.update({ where: { id }, data: { status: "SENT", sentAt: new Date(), error: null } });
  } catch (error) {
    await prisma.message.update({ where: { id }, data: { status: "FAILED", error: (error instanceof Error ? error.message : "Unknown error").slice(0, 255) } });
    throw error;
  }
};

export type MessageQuery = { page: number; pageSize: number; patientId?: string | null; status?: "QUEUED" | "SENT" | "FAILED" | "SKIPPED" };

// Lists messages to patients the user may see.
export const listMessages = async (auth: AuthContext, query: MessageQuery) => {
  const where = { organizationId: auth.organizationId, patientId: query.patientId ?? undefined, status: query.status, patient: patientScope(auth) };
  const [items, total] = await Promise.all([
    prisma.message.findMany({ where, omit: { organizationId: true }, include: { patient: { select: { id: true, firstName: true, lastName: true, patientNumber: true } } }, orderBy: { createdAt: "desc" }, ...toSkipTake(query) }),
    prisma.message.count({ where }),
  ]);
  return toPage(items, total, query);
};
