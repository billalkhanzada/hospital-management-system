import { createAccessLink } from "../common/access-links.js";
import { addDays, DAY, dateOnly, today } from "../common/time.js";
import { prisma } from "../database/prisma.js";
import { warnAboutAuthorizations } from "../modules/authorizations/authorizations.operations.js";
import { bookingAddress } from "../modules/messages/appointment-messages.js";
import { messagePatient, recipientSelect } from "../modules/messages/messages.operations.js";
import { createNotification, findRecipients } from "../modules/notifications/notifications.repository.js";

type Clinic = { id: string; name: string; slug: string; timezone: string; currency: string; feedbackOn: boolean; recallsOn: boolean; onlineBookingOn: boolean };
const BATCH = 100;

// Invites patients whose next check-up is due.
const sendRecalls = async (clinic: Clinic): Promise<void> => {
  const due = await prisma.recall.findMany({ where: { organizationId: clinic.id, status: "PENDING", dueOn: { lte: dateOnly(addDays(today(clinic.timezone), 7)) as Date }, patient: { archivedAt: null } }, include: { patient: { select: recipientSelect } }, take: BATCH });
  for (const recall of due) {
    const claimed = await prisma.recall.updateMany({ where: { id: recall.id, status: "PENDING" }, data: { status: "SENT", sentAt: new Date() } });
    if (!claimed.count) continue;
    const action = clinic.onlineBookingOn ? `Book a time here: ${bookingAddress(clinic.slug)}` : "Please call us to book a time.";
    await messagePatient(clinic.id, recall.patient, { kind: "recall", subject: "Time for your next visit", body: `Hello ${recall.patient.firstName},\n\nIt is time for your next visit. ${action}\n\n${clinic.name}` });
  }
};

// Asks for feedback once, within two days of a finished visit.
const askForFeedback = async (clinic: Clinic): Promise<void> => {
  const done = await prisma.appointment.findMany({ where: { organizationId: clinic.id, status: "COMPLETED", feedbackSentAt: null, completedAt: { gt: new Date(Date.now() - 2 * DAY) } }, select: { id: true, patient: { select: recipientSelect } }, take: BATCH });
  for (const { id, patient } of done) {
    const claimed = await prisma.appointment.updateMany({ where: { id, feedbackSentAt: null }, data: { feedbackSentAt: new Date() } });
    if (!claimed.count) continue;
    const link = await createAccessLink(prisma, clinic.id, "FEEDBACK", id, 30);
    await messagePatient(clinic.id, patient, { kind: "feedback", subject: "How was your visit?", body: `Hello ${patient.firstName},\n\nHow was your visit? Tell us here, it takes one minute: ${link}\n\n${clinic.name}` });
  }
};

// Reminds patients about an installment three days before it is due, if earlier payments do not cover it.
const remindInstallments = async (clinic: Clinic): Promise<void> => {
  const day = today(clinic.timezone);
  const due = await prisma.installment.findMany({
    where: { remindedAt: null, dueOn: { gte: dateOnly(day) as Date, lte: dateOnly(addDays(day, 3)) as Date }, invoice: { organizationId: clinic.id, status: { in: ["ISSUED", "PARTIALLY_PAID"] } } },
    include: { invoice: { select: { paid: true, invoiceNumber: true, patient: { select: recipientSelect }, installments: { select: { dueOn: true, amount: true } } } } }, take: BATCH,
  });
  for (const part of due) {
    const claimed = await prisma.installment.updateMany({ where: { id: part.id, remindedAt: null }, data: { remindedAt: new Date() } });
    const { paid, installments, patient, invoiceNumber } = part.invoice;
    const owedByThen = installments.filter((item) => item.dueOn <= part.dueOn).reduce((sum, item) => sum + Number(item.amount), 0);
    if (!claimed.count || Number(paid) >= owedByThen) continue;
    await messagePatient(clinic.id, patient, { kind: "installment", subject: "Payment reminder", body: `Hello ${patient.firstName},\n\n${part.amount.toFixed(2)} ${clinic.currency} for invoice ${invoiceNumber} is due on ${part.dueOn.toISOString().slice(0, 10)}.\n\n${clinic.name}` });
  }
};

// Warns stock staff about low and expiring items, at most once a week for each location.
const warnAboutStock = async (clinic: Clinic): Promise<void> => {
  const day = dateOnly(today(clinic.timezone)) as Date;
  const [locations, items] = await Promise.all([
    prisma.location.findMany({ where: { organizationId: clinic.id, isActive: true }, select: { id: true, name: true } }),
    prisma.inventoryItem.findMany({ where: { organizationId: clinic.id, isActive: true }, select: { reorderLevel: true, batches: { where: { quantity: { gt: 0 } }, select: { locationId: true, quantity: true, expiresOn: true } } } }),
  ]);
  for (const location of locations) {
    const here = items.map((item) => ({ level: item.reorderLevel, lots: item.batches.filter((lot) => lot.locationId === location.id) })).filter((item) => item.lots.length);
    const low = here.filter((item) => item.lots.filter((lot) => !lot.expiresOn || lot.expiresOn >= day).reduce((sum, lot) => sum + lot.quantity, 0) <= item.level).length;
    const expiring = here.filter((item) => item.lots.some((lot) => lot.expiresOn && lot.expiresOn.getTime() < day.getTime() + 30 * DAY)).length;
    if (!low && !expiring) continue;
    const title = `Check the stock at ${location.name}`;
    for (const userId of await findRecipients(prisma, clinic.id, location.id, "inventory.manage", "")) {
      if (await prisma.notification.count({ where: { userId, type: "INVENTORY", title, createdAt: { gt: new Date(Date.now() - 7 * DAY) } } })) continue;
      await createNotification(prisma, userId, "INVENTORY", title, `${low} low, ${expiring} expired or expiring within 30 days.`, "/stock");
    }
  }
};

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
  if (clinic.recallsOn) await sendRecalls(clinic);
  if (clinic.feedbackOn) await askForFeedback(clinic);
  await remindInstallments(clinic);
  await warnAboutStock(clinic);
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
