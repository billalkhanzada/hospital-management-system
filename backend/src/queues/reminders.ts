import { DAY } from "../common/time.js";
import { prisma } from "../database/prisma.js";
import { createNotification } from "../modules/notifications/notifications.repository.js";
import { sendMail } from "./mail.js";

const BATCH = 200;

// Formats a time for people at the clinic location.
const formatTime = (date: Date, timezone: string): string =>
  new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short", timeZone: timezone }).format(date);

// Sends reminders for upcoming appointments, once per booking.
const remindAppointments = async (organization: { id: string; name: string; reminderHours: number }): Promise<void> => {
  const now = new Date();
  const due = await prisma.appointment.findMany({
    where: {
      organizationId: organization.id, status: "SCHEDULED", reminderSentAt: null,
      startsAt: { gt: now, lte: new Date(now.getTime() + organization.reminderHours * 3_600_000) },
    },
    select: {
      id: true, startsAt: true, patient: { select: { firstName: true, email: true } },
      doctor: { select: { userId: true } }, location: { select: { name: true, timezone: true } },
    },
    orderBy: { startsAt: "asc" }, take: BATCH,
  });
  for (const item of due) {
    // Claiming first means two workers can never send the same reminder.
    const claimed = await prisma.appointment.updateMany({ where: { id: item.id, reminderSentAt: null }, data: { reminderSentAt: now } });
    if (!claimed.count) continue;
    const when = formatTime(item.startsAt, item.location.timezone);
    await createNotification(prisma, item.doctor.userId, "APPOINTMENT", "Upcoming appointment", `${when} at ${item.location.name}`, "/appointments");
    if (!item.patient.email) continue;
    const text = `Hello ${item.patient.firstName},\n\nThis is a reminder of your appointment on ${when} at ${item.location.name}.\n\n${organization.name}`;
    await sendMail({ to: item.patient.email, subject: "Appointment reminder", text });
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
  const organizations = await prisma.organization.findMany({
    select: { id: true, name: true, reminderHours: true, appointmentRemindersOn: true, taskRemindersOn: true },
  });
  for (const organization of organizations) {
    if (organization.appointmentRemindersOn) await remindAppointments(organization);
    if (organization.taskRemindersOn) await remindTasks(organization.id);
  }
  await prisma.session.deleteMany({ where: { expiresAt: { lt: new Date() } } });
  await prisma.passwordResetToken.deleteMany({ where: { expiresAt: { lt: new Date(Date.now() - 7 * DAY) } } });
};
