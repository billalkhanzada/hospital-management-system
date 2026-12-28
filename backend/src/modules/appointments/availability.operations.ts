import type { AuthContext } from "../../common/auth-context.js";
import { conflict, notFound } from "../../common/errors.js";
import { dateRange, toLocal, toUtc, weekdayOf } from "../../common/time.js";
import { prisma, type Db } from "../../database/prisma.js";
import type { AvailabilityQuery } from "../doctors/doctors.schemas.js";
import { doctorScope } from "../doctors/doctors.repository.js";
import { getActiveLocation } from "../locations/locations.operations.js";
import { BUSY_STATUSES, findOverlap } from "./appointments.repository.js";

type TimeWindow = { start: number; end: number };

// Returns the hours when the doctor works and the clinic is open.
const getWorkingWindows = async (db: Db, doctorId: string, locationId: string, weekday: number): Promise<TimeWindow[]> => {
  const [hours, shifts] = await Promise.all([
    db.locationHour.findUnique({ where: { locationId_weekday: { locationId, weekday } } }),
    db.doctorSchedule.findMany({ where: { doctorId, locationId, weekday }, orderBy: { startsAt: "asc" } }),
  ]);
  if (!hours) return [];
  return shifts
    .map((shift) => ({ start: Math.max(shift.startsAt, hours.opensAt), end: Math.min(shift.endsAt, hours.closesAt) }))
    .filter((window) => window.end > window.start);
};

// Loads an active doctor who works within the user's locations.
export const getActiveDoctor = async (auth: AuthContext, doctorId: string, db: Db = prisma) => {
  const doctor = await db.doctor.findFirst({
    where: { id: doctorId, ...doctorScope(auth) },
    select: { id: true, userId: true, specialty: true, consultationFee: true, user: { select: { status: true, firstName: true, lastName: true } } },
  });
  if (!doctor) throw notFound("Doctor");
  if (doctor.user.status !== "ACTIVE") throw conflict("This doctor's account is inactive.");
  return doctor;
};

const getSlotMinutes = async (auth: AuthContext, override: number | null): Promise<number> =>
  override ?? (await prisma.organization.findUniqueOrThrow({ where: { id: auth.organizationId }, select: { slotMinutes: true } })).slotMinutes;

// Lists free start times for a doctor on one day.
export const getAvailability = async (auth: AuthContext, doctorId: string, query: AvailabilityQuery) => {
  const location = await getActiveLocation(auth, query.locationId);
  await getActiveDoctor(auth, doctorId);
  const step = await getSlotMinutes(auth, location.slotMinutes);
  const duration = query.duration ?? step;
  const day = dateRange(query.date, query.date, location.timezone);
  const overlapsDay = { startsAt: { lt: day.lt }, endsAt: { gt: day.gte } };
  const [windows, booked, timeOff] = await Promise.all([
    getWorkingWindows(prisma, doctorId, location.id, weekdayOf(query.date)),
    prisma.appointment.findMany({
      where: { doctorId, status: { in: BUSY_STATUSES }, id: query.appointmentId ? { not: query.appointmentId } : undefined, ...overlapsDay },
      select: { startsAt: true, endsAt: true },
    }),
    prisma.doctorTimeOff.findMany({ where: { doctorId, ...overlapsDay }, select: { startsAt: true, endsAt: true } }),
  ]);
  const busy = [...booked, ...timeOff];
  const slots = windows
    .flatMap((window) => Array.from({ length: Math.max(0, Math.floor((window.end - window.start - duration) / step) + 1) }, (_, index) => window.start + index * step))
    .map((minutes) => toUtc(query.date, minutes, location.timezone))
    .filter((start) => {
      const end = new Date(start.getTime() + duration * 60_000);
      return start.getTime() > Date.now() && !busy.some((item) => item.startsAt < end && item.endsAt > start);
    });
  return { timezone: location.timezone, slotMinutes: step, isWorkingDay: windows.length > 0, slots };
};

type Booking = { doctorId: string; patientId: string; locationId: string; startsAt: Date; endsAt: Date };

// Confirms a time is free. Must run inside a transaction because it locks rows.
export const assertBookable = async (db: Db, auth: AuthContext, booking: Booking, exceptId?: string): Promise<void> => {
  // These locks make simultaneous bookings for one doctor or patient wait in line.
  await db.$queryRaw`SELECT id FROM doctors WHERE id = ${booking.doctorId} FOR UPDATE`;
  await db.$queryRaw`SELECT id FROM patients WHERE id = ${booking.patientId} FOR UPDATE`;
  const location = await getActiveLocation(auth, booking.locationId, db);
  if (booking.startsAt.getTime() <= Date.now()) throw conflict("Choose a time in the future.", { startsAt: "Choose a time in the future" });

  const start = toLocal(booking.startsAt, location.timezone);
  const end = start.minutes + (booking.endsAt.getTime() - booking.startsAt.getTime()) / 60_000;
  const windows = await getWorkingWindows(db, booking.doctorId, location.id, start.weekday);
  if (!windows.some((window) => window.start <= start.minutes && window.end >= end)) {
    throw conflict("The doctor is not working at this location at that time.", { startsAt: "Outside working hours" });
  }
  const away = await db.doctorTimeOff.count({ where: { doctorId: booking.doctorId, startsAt: { lt: booking.endsAt }, endsAt: { gt: booking.startsAt } } });
  if (away) throw conflict("The doctor is away at that time.", { startsAt: "The doctor is away" });
  if (await findOverlap(db, { doctorId: booking.doctorId }, booking.startsAt, booking.endsAt, exceptId)) {
    throw conflict("This time was just taken. Please choose another one.", { startsAt: "This time is already booked" });
  }
  if (await findOverlap(db, { patientId: booking.patientId }, booking.startsAt, booking.endsAt, exceptId)) {
    throw conflict("The patient already has an appointment at that time.", { startsAt: "The patient is already booked at this time" });
  }
};
