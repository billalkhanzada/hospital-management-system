import { Logger } from "@nestjs/common";
import type { AuthContext } from "../../common/auth-context.js";
import { writeAudit } from "../../common/audit.js";
import { conflict, notFound } from "../../common/errors.js";
import { toPage } from "../../common/pagination.js";
import { createToken } from "../../common/crypto.js";
import { dateRange, today } from "../../common/time.js";
import { inTransaction, prisma } from "../../database/prisma.js";
import type { AppointmentSource, AppointmentStatus } from "../../generated/prisma/enums.js";
import { getActiveLocation, getLocation } from "../locations/locations.operations.js";
import { createNotification } from "../notifications/notifications.repository.js";
import { offerFreedSlot } from "../followups/followups.operations.js";
import { messageAboutAppointment } from "../messages/appointment-messages.js";
import { getActivePatient } from "../patients/patients.operations.js";
import * as repository from "./appointments.repository.js";
import type { AppointmentQuery, CreateAppointmentInput, NextStatus, RescheduleInput, UpdateAppointmentInput } from "./appointments.schemas.js";
import { assertBookable, getActiveDoctor } from "./availability.operations.js";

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

// Books an appointment after checking every conflict on the server.
export const createAppointment = async (auth: AuthContext, input: CreateAppointmentInput, source: AppointmentSource = "STAFF") => {
  await getActiveLocation(auth, input.locationId);
  await getActivePatient(auth, input.patientId);
  const doctor = await getActiveDoctor(auth, input.doctorId);
  const { duration, ...details } = input;
  const isVideo = input.mode === "VIDEO";
  if (isVideo && !(await prisma.organization.count({ where: { id: auth.organizationId, videoBaseUrl: { not: null } } }))) throw conflict("Video visits are not set up in clinic settings.");
  const booking = { ...details, endsAt: addMinutes(input.startsAt, duration) };
  const extra = { source, videoRoom: isVideo ? createToken() : null };
  const appointment = await inTransaction(async (tx) => {
    await assertBookable(tx, auth, booking);
    const created = await tx.appointment.create({ data: { ...booking, ...extra, organizationId: auth.organizationId, createdById: auth.userId }, select: { id: true } });
    if (doctor.userId !== auth.userId) await createNotification(tx, doctor.userId, "APPOINTMENT", "New appointment", "A new appointment was added to your calendar.", "/appointments");
    await writeAudit(tx, auth, "appointment.created", "Appointment", created.id);
    return created;
  });
  await inform(messageAboutAppointment(appointment.id, "confirmation"));
  return appointment;
};

export const updateAppointment = async (auth: AuthContext, id: string, input: UpdateAppointmentInput): Promise<void> => {
  await getAppointment(auth, id);
  await prisma.appointment.update({ where: { id }, data: input });
  await writeAudit(prisma, auth, "appointment.updated", "Appointment", id);
};

// Moves an appointment and resets its reminder.
export const rescheduleAppointment = async (auth: AuthContext, id: string, input: RescheduleInput): Promise<void> => {
  const current = await getAppointment(auth, id);
  if (current.status !== "SCHEDULED") throw conflict("Only scheduled appointments can be moved.");
  const doctor = await getActiveDoctor(auth, input.doctorId);
  const change = { doctorId: input.doctorId, locationId: input.locationId, startsAt: input.startsAt, endsAt: addMinutes(input.startsAt, input.duration) };
  await inTransaction(async (tx) => {
    await assertBookable(tx, auth, { ...change, patientId: current.patient.id }, id);
    const moved = await tx.appointment.updateMany({ where: { id, status: "SCHEDULED" }, data: { ...change, reminderSentAt: null } });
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
  if (status === "CHECKED_IN") await giveToken(id, current.location);
};

export const cancelAppointment = async (auth: AuthContext, id: string, cancelReason: string): Promise<void> => {
  const current = await getAppointment(auth, id);
  await changeStatus(auth, id, "CANCELLED", { cancelReason });
  if (current.startsAt > new Date()) await inform(messageAboutAppointment(id, "cancellation"));
  await inform(offerFreedSlot({ organizationId: auth.organizationId, locationId: current.location.id, doctorId: current.doctor.id, startsAt: current.startsAt }));
};
