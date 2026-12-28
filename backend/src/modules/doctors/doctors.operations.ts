import type { AuthContext } from "../../common/auth-context.js";
import { writeAudit } from "../../common/audit.js";
import { conflict, invalid, notFound } from "../../common/errors.js";
import { toPage } from "../../common/pagination.js";
import { dateRange } from "../../common/time.js";
import { inTransaction, prisma } from "../../database/prisma.js";
import type { DoctorDetailsInput } from "../users/users.schemas.js";
import * as repository from "./doctors.repository.js";
import type { DoctorQuery, ScheduleInput, TimeOffInput } from "./doctors.schemas.js";

export const listDoctors = async (auth: AuthContext, query: DoctorQuery) => {
  const { items, total } = await repository.findDoctors(prisma, auth, query);
  return toPage(items.map(repository.toDoctor), total, query);
};

export const getDoctor = async (auth: AuthContext, id: string) => {
  const doctor = await repository.findDoctor(prisma, auth, id);
  if (!doctor) throw notFound("Doctor");
  return repository.toDoctor(doctor);
};

export const updateDoctor = async (auth: AuthContext, id: string, input: DoctorDetailsInput): Promise<void> => {
  await getDoctor(auth, id);
  await prisma.doctor.update({ where: { id }, data: input });
  await writeAudit(prisma, auth, "doctor.updated", "Doctor", id);
};

// Replaces the weekly shifts at locations the editor can manage.
export const replaceSchedule = async (auth: AuthContext, id: string, input: ScheduleInput): Promise<void> => {
  const doctor = await getDoctor(auth, id);
  const assigned = doctor.locations.map((location) => location.id);
  const editable = auth.locationIds ? assigned.filter((locationId) => auth.locationIds?.includes(locationId)) : assigned;
  if (!input.shifts.every((shift) => editable.includes(shift.locationId))) {
    throw invalid("The doctor must be assigned to every location in the schedule.", { shifts: "Choose one of the doctor's locations" });
  }
  await inTransaction(async (tx) => {
    const others = await tx.doctorSchedule.findMany({ where: { doctorId: id, locationId: { notIn: editable } } });
    const clash = others.some((other) => input.shifts.some((shift) =>
      shift.weekday === other.weekday && shift.startsAt < other.endsAt && other.startsAt < shift.endsAt));
    if (clash) throw conflict("A shift overlaps the doctor's hours at another location.");
    await tx.doctorSchedule.deleteMany({ where: { doctorId: id, locationId: { in: editable } } });
    await tx.doctorSchedule.createMany({ data: input.shifts.map((shift) => ({ ...shift, doctorId: id })) });
    await writeAudit(tx, auth, "doctor.schedule_updated", "Doctor", id);
  });
};

// Adds days off. Booked appointments must be moved first.
export const addTimeOff = async (auth: AuthContext, id: string, input: TimeOffInput) => {
  await getDoctor(auth, id);
  const range = dateRange(input.startsOn, input.endsOn, auth.timezone);
  return inTransaction(async (tx) => {
    // Locking the doctor row stops a booking from slipping in at the same time.
    await tx.$queryRaw`SELECT id FROM doctors WHERE id = ${id} FOR UPDATE`;
    const booked = await tx.appointment.count({
      where: { doctorId: id, status: { in: ["SCHEDULED", "CHECKED_IN"] }, startsAt: { lt: range.lt }, endsAt: { gt: range.gte } },
    });
    if (booked) throw conflict(`Move or cancel ${booked} appointment(s) in this period first.`);
    const entry = await tx.doctorTimeOff.create({ data: { doctorId: id, startsAt: range.gte, endsAt: range.lt, reason: input.reason } });
    await writeAudit(tx, auth, "doctor.time_off_added", "Doctor", id);
    return { id: entry.id };
  });
};

export const removeTimeOff = async (auth: AuthContext, id: string, timeOffId: string): Promise<void> => {
  await getDoctor(auth, id);
  const removed = await prisma.doctorTimeOff.deleteMany({ where: { id: timeOffId, doctorId: id } });
  if (!removed.count) throw notFound("Time off");
  await writeAudit(prisma, auth, "doctor.time_off_removed", "Doctor", id);
};
