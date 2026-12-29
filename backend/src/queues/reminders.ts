import { DAY } from "../common/time.js";
import { prisma } from "../database/prisma.js";
import { isClosed } from "../modules/auth/session.operations.js";
import { createNotification } from "../modules/notifications/notifications.repository.js";
import { formatWhen, messageAboutAppointment } from "../modules/messages/appointment-messages.js";
import { syncClinic } from "../modules/settings/sync.operations.js";
import { cleanUp, runFollowUps } from "./follow-up-jobs.js";

const BATCH = 200;

// Sends reminders for upcoming appointments, once per booking.
const remindAppointments = async (organization: { id: string; reminderHours: number }): Promise<void> => {
  const now = new Date();
  const due = await prisma.appointment.findMany({
    where: {
      organizationId: organization.id, status: "SCHEDULED", reminderSentAt: null,
      startsAt: { gt: now, lte: new Date(now.getTime() + organization.reminderHours * 3_600_000) },
    },
    select: {
      id: true, startsAt: true, doctor: { select: { userId: true } }, location: { select: { name: true, timezone: true } },
    },
    orderBy: { startsAt: "asc" }, take: BATCH,
  });
  for (const item of due) {
    // Claiming first means two workers can never send the same reminder.
    const claimed = await prisma.appointment.updateMany({ where: { id: item.id, reminderSentAt: null }, data: { reminderSentAt: now } });
    if (!claimed.count) continue;
    const when = formatWhen(item.startsAt, item.location.timezone);
    await createNotification(prisma, item.doctor.userId, "APPOINTMENT", "Upcoming appointment", `${when} at ${item.location.name}`, "/appointments");
    await messageAboutAppointment(item.id, "reminder");
  }
};

// Notifies people about tasks and follow-ups due within a day.
const remindTasks = async (organizationId: string): Promise<void> => {
  const now = new Date();
  const due = await prisma.task.findMany({
    where: {
      organizationId, status: { in: ["OPEN", "IN_PROGRESS"] }, reminderSentAt: null, assignedToId: { not: null },
      dueAt: { lte: new Date(now.getTime() + DAY) },
    },
    select: { id: true, type: true, title: true, assignedToId: true }, take: BATCH,
  });
  for (const task of due) {
    const claimed = await prisma.task.updateMany({ where: { id: task.id, reminderSentAt: null }, data: { reminderSentAt: now } });
    if (!claimed.count || !task.assignedToId) continue;
    const isFollowUp = task.type === "FOLLOW_UP";
    await createNotification(prisma, task.assignedToId, isFollowUp ? "FOLLOW_UP" : "TASK", isFollowUp ? "Follow-up due" : "Task due", task.title, "/tasks");
  }
};

// Sends due reminders and removes expired sessions.
export const runMaintenance = async (): Promise<void> => {
  const clinics = await prisma.organization.findMany();
  const organizations = clinics.filter((clinic) => !isClosed(clinic));
  for (const organization of organizations) {
    if (organization.appointmentRemindersOn) await remindAppointments(organization);
    if (organization.taskRemindersOn) await remindTasks(organization.id);
    await runFollowUps(organization);
    await syncClinic(organization.id);
  }
  await cleanUp();
  await prisma.session.deleteMany({ where: { expiresAt: { lt: new Date() } } });
  await prisma.passwordResetToken.deleteMany({ where: { expiresAt: { lt: new Date(Date.now() - 7 * DAY) } } });
};
