import { locationScope, type AuthContext } from "../../common/auth-context.js";
import { conflict, invalid, notFound } from "../../common/errors.js";
import { addDays, dateRange, toLocal, toUtc, today, weekdayOf } from "../../common/time.js";
import { prisma, type Db } from "../../database/prisma.js";
import type { AvailabilityQuery } from "../doctors/doctors.schemas.js";
import { doctorScope } from "../doctors/doctors.repository.js";
import { getActiveLocation } from "../locations/locations.operations.js";
import { getBookableVisitType } from "../visit-types/visit-types.operations.js";
import type { NextOpeningsQuery } from "../visit-types/visit-types.schemas.js";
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
  const visitType = query.visitTypeId ? await getBookableVisitType(prisma, auth.organizationId, query.visitTypeId, doctorId) : null;
  const duration = query.duration ?? visitType?.minutes ?? step;
  const day = dateRange(query.date, query.date, location.timezone);
  const overlapsDay = { startsAt: { lt: day.lt }, endsAt: { gt: day.gte } };
  const exceptId = query.appointmentId ? { not: query.appointmentId } : undefined;
  const [windows, booked, timeOff, rooms] = await Promise.all([
    getWorkingWindows(prisma, doctorId, location.id, weekdayOf(query.date)),
    prisma.appointment.findMany({
      where: { doctorId, status: { in: BUSY_STATUSES }, id: exceptId, ...overlapsDay },
      select: { startsAt: true, endsAt: true },
    }),
    prisma.doctorTimeOff.findMany({ where: { doctorId, ...overlapsDay }, select: { startsAt: true, endsAt: true } }),
    visitType?.needsRoom
      ? prisma.room.findMany({ where: { locationId: location.id, isActive: true }, select: { appointments: { where: { status: { in: BUSY_STATUSES }, id: exceptId, ...overlapsDay }, select: { startsAt: true, endsAt: true } } } })
      : null,
  ]);
  const isFree = (taken: { startsAt: Date; endsAt: Date }[], start: Date, end: Date): boolean => !taken.some((item) => item.startsAt < end && item.endsAt > start);
  const busy = [...booked, ...timeOff];
  const slots = windows
    .flatMap((window) => Array.from({ length: Math.max(0, Math.floor((window.end - window.start - duration) / step) + 1) }, (_, index) => window.start + index * step))
    .map((minutes) => toUtc(query.date, minutes, location.timezone))
    .filter((start) => {
      const end = new Date(start.getTime() + duration * 60_000);
      return start.getTime() > Date.now() && isFree(busy, start, end) && (!rooms || rooms.some((room) => isFree(room.appointments, start, end)));
    });
  return { timezone: location.timezone, slotMinutes: step, isWorkingDay: windows.length > 0, slots };
};

const SEARCH_DAYS = 42;
const OPENINGS = 12;

// Finds the soonest free times across every allowed doctor and location.
export const findNextOpenings = async (auth: AuthContext, query: NextOpeningsQuery) => {
  const visitType = await getBookableVisitType(prisma, auth.organizationId, query.visitTypeId);
  const shifts = await prisma.doctorSchedule.findMany({
    where: {
      doctorId: query.doctorId ?? undefined, location: { isActive: true, organizationId: auth.organizationId }, locationId: locationScope(auth, query.locationId),
      doctor: { ...doctorScope(auth), user: { status: "ACTIVE" }, visitTypes: visitType.doctors.length ? { some: { id: visitType.id } } : undefined },
    },
    distinct: ["doctorId", "locationId", "weekday"],
    select: { weekday: true, location: { select: { id: true, name: true, timezone: true } }, doctor: { select: { id: true, user: { select: { firstName: true, lastName: true } } } } },
  });
  const openings: { startsAt: Date; doctor: { id: string; firstName: string; lastName: string }; location: { id: string; name: string; timezone: string } }[] = [];
  const first = query.from > today(auth.timezone) ? query.from : today(auth.timezone);
  for (let offset = 0; offset < SEARCH_DAYS && openings.length < OPENINGS; offset += 1) {
    const date = addDays(first, offset);
    const working = shifts.filter((shift) => shift.weekday === weekdayOf(date));
    const found = await Promise.all(working.map(async ({ doctor, location }) => {
      const { slots } = await getAvailability(auth, doctor.id, { locationId: location.id, date, visitTypeId: visitType.id });
      // A few times per doctor keep the list varied.
      return slots.slice(0, 3).map((startsAt) => ({ startsAt, doctor: { id: doctor.id, ...doctor.user }, location }));
    }));
    openings.push(...found.flat().sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime()));
  }
  return { minutes: visitType.minutes, openings: openings.slice(0, OPENINGS) };
};

// Locks the rooms of a location and picks the wanted one, or the first free one.
export const reserveRoom = async (db: Db, booking: Pick<Booking, "locationId" | "startsAt" | "endsAt" | "roomId" | "needsRoom">, exceptId?: string): Promise<string | null> => {
  if (!booking.roomId && !booking.needsRoom) return null;
  await db.$queryRaw`SELECT id FROM rooms WHERE locationId = ${booking.locationId} ORDER BY id FOR UPDATE`;
  const rooms = await db.room.findMany({ where: { locationId: booking.locationId, isActive: true, id: booking.roomId ?? undefined }, select: { id: true }, orderBy: { name: "asc" } });
  if (booking.roomId && !rooms.length) throw invalid("Choose a room at this location.", { roomId: "Choose a room at this location" });
  for (const { id } of rooms) if (!(await findOverlap(db, { roomId: id }, booking.startsAt, booking.endsAt, exceptId))) return id;
  throw booking.roomId ? conflict("This room is already booked at that time.", { roomId: "This room is already booked" }) : conflict("No room is free at that time.", { startsAt: "No room is free at this time" });
};

type Booking = { doctorId: string; patientId: string; locationId: string; startsAt: Date; endsAt: Date; roomId?: string | null; needsRoom?: boolean };

// Confirms a time is free and returns the room. Must run inside a transaction because it locks rows.
export const assertBookable = async (db: Db, auth: AuthContext, booking: Booking, exceptId?: string): Promise<{ roomId: string | null }> => {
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
  return { roomId: await reserveRoom(db, booking, exceptId) };
};
