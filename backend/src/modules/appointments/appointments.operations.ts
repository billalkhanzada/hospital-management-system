import { HttpException, Logger } from "@nestjs/common";
import type { AuthContext } from "../../common/auth-context.js";
import { writeAudit } from "../../common/audit.js";
import { conflict, notFound } from "../../common/errors.js";
import { toPage } from "../../common/pagination.js";
import { addDays, dateRange, toLocal, toUtc, today } from "../../common/time.js";
import { randomUUID } from "node:crypto";
import { inTransaction, prisma } from "../../database/prisma.js";
import type { AppointmentSource, AppointmentStatus } from "../../generated/prisma/enums.js";
import { getActiveLocation, getLocation } from "../locations/locations.operations.js";
import { createNotification } from "../notifications/notifications.repository.js";
import { offerFreedSlot } from "../followups/followups.operations.js";
import { sendVisitForms } from "../forms/forms.operations.js";
import { startSteps, stopSteps } from "../tasks/workflow.operations.js";
import { getBookableVisitType } from "../visit-types/visit-types.operations.js";
import { messageAboutAppointment } from "../messages/appointment-messages.js";
import { getActivePatient } from "../patients/patients.operations.js";
import * as repository from "./appointments.repository.js";
import type { AppointmentQuery, CreateAppointmentInput, NextStatus, RescheduleInput, UpdateAppointmentInput } from "./appointments.schemas.js";
import { assertBookable, getActiveDoctor, reserveRoom } from "./availability.operations.js";

// The statuses an appointment may come from before each change.
const ALLOWED_FROM: Record<NextStatus | "CANCELLED", AppointmentStatus[]> = {
  CHECKED_IN: ["SCHEDULED"],
  IN_PROGRESS: ["SCHEDULED", "CHECKED_IN"],
  COMPLETED: ["CHECKED_IN", "IN_PROGRESS"],
  NO_SHOW: ["SCHEDULED"],
  CANCELLED: ["SCHEDULED", "CHECKED_IN"],
};

export const listAppointments = async (auth: AuthContext, query: AppointmentQuery) => {
  const timezone = query.locationId ? (await getLocation(auth, query.locationId)).timezone : auth.timezone;
  const { items, total } = await repository.findAppointments(prisma, auth, query, timezone);
  return toPage(items.map(repository.toAppointment), total, query);
};

export const getAppointment = async (auth: AuthContext, id: string) => {
  const appointment = await repository.findAppointment(prisma, auth, id);
  if (!appointment) throw notFound("Appointment");
  return repository.toAppointment(appointment);
};

const addMinutes = (date: Date, minutes: number): Date => new Date(date.getTime() + minutes * 60_000);

const logger = new Logger("Appointments");

// A message problem must never undo a booking.
const inform = (work: Promise<void>): Promise<void> => work.catch((error: unknown) => logger.error(`Message failed: ${error instanceof Error ? error.message : "unknown"}`));

type Booked = { id: string; booked: number; skipped: { startsAt: Date; reason: string }[] };

// Books an appointment, or a whole series, after checking every conflict on the server.
export const createAppointment = async (auth: AuthContext, input: CreateAppointmentInput, source: AppointmentSource = "STAFF"): Promise<Booked> => {
  const { repeat, ...first } = input;
  if (!repeat) return { ...(await bookOne(auth, first, source)), booked: 1, skipped: [] };
  const { timezone } = await getActiveLocation(auth, input.locationId);
  const seriesId = randomUUID();
  const start = toLocal(input.startsAt, timezone);
  // The first visit must fit. Later dates that do not fit are reported and left out.
  const { id } = await bookOne(auth, first, source, seriesId);
  const skipped: Booked["skipped"] = [];
  for (let index = 1; index < repeat.times; index += 1) {
    const startsAt = toUtc(addDays(start.date, index * repeat.everyWeeks * 7), start.minutes, timezone);
    await bookOne(auth, { ...first, startsAt }, source, seriesId, false).catch((error: unknown) => {
      if (!(error instanceof HttpException)) throw error;
      skipped.push({ startsAt, reason: error.message });
    });
  }
  return { id, booked: repeat.times - skipped.length, skipped };
};

const bookOne = async (auth: AuthContext, input: Omit<CreateAppointmentInput, "repeat">, source: AppointmentSource, seriesId?: string, isAnnounced = true): Promise<{ id: string }> => {
  await getActiveLocation(auth, input.locationId);
  await getActivePatient(auth, input.patientId, prisma, true);
  const doctor = await getActiveDoctor(auth, input.doctorId);
  const visitType = input.visitTypeId ? await getBookableVisitType(prisma, auth.organizationId, input.visitTypeId, input.doctorId) : null;
  const { duration, ...details } = input;
  const booking = { ...details, seriesId, endsAt: addMinutes(input.startsAt, duration) };
  const appointment = await inTransaction(async (tx) => {
    const { roomId } = await assertBookable(tx, auth, { ...booking, needsRoom: visitType?.needsRoom });
    const created = await tx.appointment.create({ data: { ...booking, roomId, source, organizationId: auth.organizationId, createdById: auth.userId }, select: { id: true } });
    if (doctor.userId !== auth.userId) await createNotification(tx, doctor.userId, "APPOINTMENT", "New appointment", "A new appointment was added to your calendar.", "/appointments");
    await writeAudit(tx, auth, "appointment.created", "Appointment", created.id);
    return created;
  });
  if (isAnnounced) {
    await inform(messageAboutAppointment(appointment.id, "confirmation"));
    if (visitType) await inform(sendVisitForms(auth, input.patientId, visitType.id, appointment.id));
  }
  return appointment;
};

// Changes the visit type, room or reason. The time stays the same.
export const updateAppointment = async (auth: AuthContext, id: string, input: UpdateAppointmentInput): Promise<void> => {
  const current = await getAppointment(auth, id);
  if (input.visitTypeId && input.visitTypeId !== current.visitType?.id) await getBookableVisitType(prisma, auth.organizationId, input.visitTypeId, current.doctor.id);
  await inTransaction(async (tx) => {
    const isOpen = current.status === "SCHEDULED" || current.status === "CHECKED_IN";
    const roomId = input.roomId && input.roomId !== current.room?.id && isOpen
      ? await reserveRoom(tx, { roomId: input.roomId, locationId: current.location.id, startsAt: current.startsAt, endsAt: current.endsAt }, id)
      : input.roomId === undefined || !isOpen ? undefined : input.roomId;
    await tx.appointment.update({ where: { id }, data: { visitTypeId: input.visitTypeId, reason: input.reason, roomId } });
    await writeAudit(tx, auth, "appointment.updated", "Appointment", id);
  });
};

// Lists who changed an appointment and when.
export const listAppointmentHistory = async (auth: AuthContext, id: string) => {
  await getAppointment(auth, id);
  return prisma.auditLog.findMany({
    where: { organizationId: auth.organizationId, entity: "Appointment", entityId: id }, orderBy: { createdAt: "asc" }, take: 100,
    select: { id: true, action: true, detail: true, createdAt: true, user: { select: { firstName: true, lastName: true } } },
  });
};

// Moves an appointment and resets its reminder.
export const rescheduleAppointment = async (auth: AuthContext, id: string, input: RescheduleInput): Promise<void> => {
  const current = await getAppointment(auth, id);
  if (current.status !== "SCHEDULED") throw conflict("Only scheduled appointments can be moved.");
  const doctor = await getActiveDoctor(auth, input.doctorId);
  const visitType = current.visitType ? await prisma.visitType.findUnique({ where: { id: current.visitType.id }, select: { needsRoom: true } }) : null;
  const change = { doctorId: input.doctorId, locationId: input.locationId, startsAt: input.startsAt, endsAt: addMinutes(input.startsAt, input.duration) };
  await inTransaction(async (tx) => {
    const { roomId } = await assertBookable(tx, auth, { ...change, patientId: current.patient.id, roomId: input.roomId, needsRoom: visitType?.needsRoom || Boolean(current.room) }, id);
    const moved = await tx.appointment.updateMany({ where: { id, status: "SCHEDULED" }, data: { ...change, roomId, reminderSentAt: null, confirmedAt: null, moveAskedAt: null, moveNote: null } });
    if (!moved.count) throw conflict("This appointment was changed by someone else. Please refresh.");
    if (doctor.userId !== auth.userId) await createNotification(tx, doctor.userId, "APPOINTMENT", "Appointment moved", "An appointment in your calendar has a new time.", "/appointments");
    await writeAudit(tx, auth, "appointment.rescheduled", "Appointment", id, { from: current.startsAt.toISOString(), to: input.startsAt.toISOString() });
  });
  await inform(messageAboutAppointment(id, "moved"));
  await inform(offerFreedSlot({ organizationId: auth.organizationId, locationId: current.location.id, doctorId: current.doctor.id, startsAt: current.startsAt }));
};

// Applies a status change only when the current status allows it.
const changeStatus = async (auth: AuthContext, id: string, status: NextStatus | "CANCELLED", extra: { cancelReason?: string } = {}): Promise<void> => {
  const now = new Date();
  const changed = await prisma.appointment.updateMany({
    where: { id, status: { in: ALLOWED_FROM[status] } },
    data: { status, ...extra, checkedInAt: status === "CHECKED_IN" ? now : undefined, completedAt: status === "COMPLETED" ? now : undefined },
  });
  if (!changed.count) throw conflict("This appointment can no longer be changed that way. Please refresh.");
  await writeAudit(prisma, auth, `appointment.${status.toLowerCase()}`, "Appointment", id);
};

// Gives the next token of the day at this location.
const giveToken = (id: string, location: { id: string; timezone: string }): Promise<void> =>
  inTransaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM locations WHERE id = ${location.id} FOR UPDATE`;
    const day = today(location.timezone);
    const last = await tx.appointment.aggregate({ where: { locationId: location.id, checkedInAt: dateRange(day, day, location.timezone) }, _max: { tokenNumber: true } });
    await tx.appointment.update({ where: { id }, data: { tokenNumber: (last._max.tokenNumber ?? 0) + 1 } });
  });

// Shows a token on the waiting-room screen.
export const callPatient = async (auth: AuthContext, id: string): Promise<void> => {
  await getAppointment(auth, id);
  const changed = await prisma.appointment.updateMany({ where: { id, status: { in: ["CHECKED_IN", "IN_PROGRESS"] }, tokenNumber: { not: null } }, data: { calledAt: new Date() } });
  if (!changed.count) throw conflict("Check the patient in first.");
  await writeAudit(prisma, auth, "appointment.called", "Appointment", id);
};

export const setAppointmentStatus = async (auth: AuthContext, id: string, status: NextStatus): Promise<void> => {
  const current = await getAppointment(auth, id);
  if (status === "NO_SHOW" && current.startsAt > new Date()) throw conflict("A no-show can be recorded only after the start time.");
  await changeStatus(auth, id, status);
  if (status === "CHECKED_IN") {
    await giveToken(id, current.location);
    await inTransaction((tx) => startSteps(tx, auth, id));
  }
  if (status === "NO_SHOW") await inTransaction((tx) => stopSteps(tx, id));
};

// Cancels one appointment, or this one and every later one of its series.
export const cancelAppointment = async (auth: AuthContext, id: string, cancelReason: string, wholeSeries = false): Promise<void> => {
  const current = await getAppointment(auth, id);
  await cancelOne(auth, current, cancelReason);
  if (!wholeSeries || !current.seriesId) return;
  const later = await prisma.appointment.findMany({ where: { organizationId: auth.organizationId, seriesId: current.seriesId, status: "SCHEDULED", startsAt: { gt: current.startsAt } }, select: { id: true } });
  for (const item of later) await cancelOne(auth, await getAppointment(auth, item.id), cancelReason);
};

const cancelOne = async (auth: AuthContext, current: Awaited<ReturnType<typeof getAppointment>>, cancelReason: string): Promise<void> => {
  const { id } = current;
  await changeStatus(auth, id, "CANCELLED", { cancelReason });
  await inTransaction((tx) => stopSteps(tx, id));
  if (current.startsAt > new Date()) await inform(messageAboutAppointment(id, "cancellation"));
  await inform(offerFreedSlot({ organizationId: auth.organizationId, locationId: current.location.id, doctorId: current.doctor.id, startsAt: current.startsAt }));
};
