import { locationScope, type AuthContext } from "../../common/auth-context.js";
import { toSkipTake } from "../../common/pagination.js";
import { dateRange } from "../../common/time.js";
import type { Db } from "../../database/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type { AppointmentStatus } from "../../generated/prisma/enums.js";
import type { AppointmentQuery } from "./appointments.schemas.js";

export const appointmentSelect = {
  id: true, type: true, status: true, startsAt: true, endsAt: true, reason: true, cancelReason: true, checkedInAt: true, completedAt: true, source: true, tokenNumber: true, calledAt: true, seriesId: true, confirmedAt: true, moveAskedAt: true, moveNote: true,
  visitType: { select: { id: true, name: true } }, room: { select: { id: true, name: true } },
  patient: { select: { id: true, firstName: true, lastName: true, patientNumber: true, phone: true } },
  doctor: { select: { id: true, specialty: true, user: { select: { firstName: true, lastName: true } } } },
  location: { select: { id: true, name: true, timezone: true } },
  encounter: { select: { id: true } },
} satisfies Prisma.AppointmentSelect;

type AppointmentRow = Prisma.AppointmentGetPayload<{ select: typeof appointmentSelect }>;

// Flattens the doctor's name and visit id for the frontend.
export const toAppointment = ({ doctor, encounter, ...row }: AppointmentRow) => ({
  ...row, encounterId: encounter?.id ?? null,
  doctor: { id: doctor.id, specialty: doctor.specialty, firstName: doctor.user.firstName, lastName: doctor.user.lastName },
});

// Finds one page of appointments and the total count.
export const findAppointments = async (db: Db, auth: AuthContext, query: AppointmentQuery, timezone: string) => {
  const from = query.from ?? query.to;
  const range = from ? dateRange(from, query.to ?? "9998-12-30", timezone) : undefined;
  const where: Prisma.AppointmentWhereInput = {
    organizationId: auth.organizationId, locationId: locationScope(auth, query.locationId), doctorId: query.doctorId ?? undefined,
    patientId: query.patientId ?? undefined, roomId: query.roomId ?? undefined, visitTypeId: query.visitTypeId ?? undefined, status: query.status?.length ? { in: query.status } : undefined, startsAt: range, moveAskedAt: query.asked ? { not: null } : undefined, ...(query.asked && { status: "SCHEDULED" as const }),
  };
  const [items, total] = await Promise.all([
    db.appointment.findMany({ where, select: appointmentSelect, orderBy: { startsAt: query.order as "asc" | "desc" }, ...toSkipTake(query) }),
    db.appointment.count({ where }),
  ]);
  return { items, total };
};

export const findAppointment = (db: Db, auth: AuthContext, id: string) =>
  db.appointment.findFirst({ where: { id, organizationId: auth.organizationId, locationId: locationScope(auth) }, select: appointmentSelect });

export const BUSY_STATUSES: AppointmentStatus[] = ["SCHEDULED", "CHECKED_IN", "IN_PROGRESS", "COMPLETED"];

// Finds an appointment that overlaps the time for this doctor, patient or room.
export const findOverlap = (db: Db, person: { doctorId: string } | { patientId: string } | { roomId: string }, startsAt: Date, endsAt: Date, exceptId?: string) =>
  db.appointment.findFirst({
    where: { ...person, status: { in: BUSY_STATUSES }, startsAt: { lt: endsAt }, endsAt: { gt: startsAt }, id: exceptId ? { not: exceptId } : undefined },
    select: { id: true },
  });
