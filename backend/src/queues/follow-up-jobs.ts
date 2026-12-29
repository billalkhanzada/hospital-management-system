import { DAY } from "../common/time.js";
import { prisma } from "../database/prisma.js";
import { warnAboutAuthorizations } from "../modules/authorizations/authorizations.operations.js";
import { createNotification, findRecipients } from "../modules/notifications/notifications.repository.js";

type Clinic = { id: string; timezone: string };

// Tells the front desk once a day that WhatsApp messages wait for them.
const announceMessages = async (clinic: Clinic): Promise<void> => {
  const title = "WhatsApp messages to send";
  const waiting = await prisma.message.groupBy({ by: ["patientId"], where: { organizationId: clinic.id, status: "TO_SEND" }, _count: true });
  if (!waiting.length) return;
  const patients = await prisma.patient.findMany({ where: { id: { in: waiting.flatMap((row) => row.patientId ?? []) } }, select: { locationId: true }, distinct: ["locationId"] });
  const userIds = new Set((await Promise.all(patients.map(({ locationId }) => findRecipients(prisma, clinic.id, locationId, "followups.manage", "")))).flat());
  for (const userId of userIds) {
    if (await prisma.notification.count({ where: { userId, type: "MESSAGE", title, createdAt: { gt: new Date(Date.now() - DAY) } } })) continue;
    await createNotification(prisma, userId, "MESSAGE", title, "Open Follow-ups, Messages and send them with one click.", "/follow-ups?tab=messages");
  }
};

export const runFollowUps = async (clinic: Clinic): Promise<void> => {
  await announceMessages(clinic);
  await warnAboutAuthorizations(clinic);
};

// Deletes expired sessions and links, and closes old messages.
export const cleanUp = async (): Promise<void> => {
  const now = new Date();
  await prisma.patientSession.deleteMany({ where: { expiresAt: { lt: now } } });
  await prisma.accessLink.deleteMany({ where: { expiresAt: { lt: new Date(now.getTime() - 7 * DAY) } } });
  // A message that nobody sent within a week is no longer useful.
  await prisma.message.updateMany({ where: { status: "TO_SEND", createdAt: { lt: new Date(now.getTime() - 7 * DAY) } }, data: { status: "SKIPPED", error: "Nobody sent this on WhatsApp within a week." } });
};
