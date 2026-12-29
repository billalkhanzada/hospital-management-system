import type { Prisma } from "../../generated/prisma/client.js";
import * as Yup from "yup";
import type { AuthContext } from "../../common/auth-context.js";
import { writeAudit } from "../../common/audit.js";
import { conflict } from "../../common/errors.js";
import { env } from "../../config/env.js";
import { prisma } from "../../database/prisma.js";
import { requiredText } from "../../validators/fields.js";
import { messagePatient } from "../messages/messages.operations.js";
import { createNotification, findRecipients } from "../notifications/notifications.repository.js";
import { getActivePatient, getPatient } from "../patients/patients.operations.js";
import { openRecords, patientScope } from "../patients/patients.repository.js";

export const secureMessageSchema = Yup.object({ text: requiredText("Message", 4000) });
const MAX_UNREAD = 20;
const select = { id: true, patientId: true, fromPatient: true, authorName: true, text: true, readAt: true, createdAt: true } as const satisfies Prisma.SecureMessageSelect;

// Lists the newest patient messages that nobody opened yet, one line per patient.
export const listUnread = (auth: AuthContext) =>
  prisma.patient.findMany({
    where: { ...patientScope(auth), AND: [openRecords(auth)], secureMessages: { some: { fromPatient: true, readAt: null } } }, take: 200,
    select: { id: true, firstName: true, lastName: true, patientNumber: true, _count: { select: { secureMessages: { where: { fromPatient: true, readAt: null } } } }, secureMessages: { where: { fromPatient: true, readAt: null }, orderBy: { createdAt: "desc" }, take: 1, select: { createdAt: true } } },
  });

// Opens the conversation and marks the patient's messages as read.
export const openConversation = async (auth: AuthContext, patientId: string) => {
  await getPatient(auth, patientId);
  await prisma.secureMessage.updateMany({ where: { patientId, fromPatient: true, readAt: null }, data: { readAt: new Date() } });
  await writeAudit(prisma, auth, "secure_message.viewed", "Patient", patientId);
  return prisma.secureMessage.findMany({ where: { patientId }, select, orderBy: { createdAt: "asc" }, take: 500 });
};

// Sends a message into the portal. The notice outside the portal never repeats the text.
export const replyToPatient = async (auth: AuthContext, patientId: string, text: string): Promise<{ id: string }> => {
  await getActivePatient(auth, patientId);
  const patient = await prisma.patient.findUniqueOrThrow({ where: { id: patientId }, include: { organization: { select: { name: true, slug: true } } } });
  const message = await prisma.secureMessage.create({ data: { organizationId: auth.organizationId, patientId, fromPatient: false, authorId: auth.userId, authorName: auth.userName, text }, select: { id: true } });
  await writeAudit(prisma, auth, "secure_message.sent", "Patient", patientId, { messageId: message.id });
  await messagePatient(auth.organizationId, patient, { kind: "portal", subject: `New message from ${patient.organization.name}`, body: `Hello ${patient.firstName},\n\nYou have a new message. Sign in to read it: ${env.WEB_ORIGIN}/portal/${patient.organization.slug}\n\n${patient.organization.name}` });
  return message;
};

export const listForPatient = async (patientIds: string[]) => {
  await prisma.secureMessage.updateMany({ where: { patientId: { in: patientIds }, fromPatient: false, readAt: null }, data: { readAt: new Date() } });
  return prisma.secureMessage.findMany({ where: { patientId: { in: patientIds } }, select, orderBy: { createdAt: "asc" }, take: 500 });
};

export const writeAsPatient = async (organizationId: string, patientId: string, text: string): Promise<{ id: string }> => {
  const patient = await prisma.patient.findUniqueOrThrow({ where: { id: patientId }, select: { firstName: true, lastName: true, locationId: true } });
  if ((await prisma.secureMessage.count({ where: { patientId, fromPatient: true, readAt: null } })) >= MAX_UNREAD) throw conflict("The clinic has not read your earlier messages yet. Please call if it is urgent.");
  const message = await prisma.secureMessage.create({ data: { organizationId, patientId, fromPatient: true, authorName: `${patient.firstName} ${patient.lastName}`, text }, select: { id: true } });
  for (const userId of await findRecipients(prisma, organizationId, patient.locationId, "followups.manage", "")) await createNotification(prisma, userId, "MESSAGE", "New message from a patient", "A patient wrote in the portal.", `/patients/${patientId}?tab=messages`);
  return message;
};
