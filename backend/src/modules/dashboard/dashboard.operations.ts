import { can, locationScope, type AuthContext } from "../../common/auth-context.js";
import { dateRange, today } from "../../common/time.js";
import { prisma } from "../../database/prisma.js";
import type { AppointmentStatus } from "../../generated/prisma/enums.js";
import { appointmentSelect, toAppointment } from "../appointments/appointments.repository.js";
import { getLocation } from "../locations/locations.operations.js";
import { patientScope } from "../patients/patients.repository.js";
import { runReport } from "../reports/reports.operations.js";

type Scope = { auth: AuthContext; locationId: string | null; day: string; range: { gte: Date; lt: Date }; doctorId: string | undefined };

const inScope = ({ auth, locationId }: Scope) => ({ organizationId: auth.organizationId, locationId: locationScope(auth, locationId) });

// Counts today's appointments by status and lists them for the day timeline.
const loadAppointments = async (scope: Scope) => {
  const where = { ...inScope(scope), doctorId: scope.doctorId };
  const [groups, day, upcoming] = await Promise.all([
    prisma.appointment.groupBy({ by: ["status"], where: { ...where, startsAt: scope.range }, _count: { _all: true } }),
    prisma.appointment.findMany({ where: { ...where, startsAt: scope.range, status: { notIn: ["CANCELLED"] } }, select: appointmentSelect, orderBy: { startsAt: "asc" }, take: 200 }),
    prisma.appointment.findMany({ where: { ...where, startsAt: { gt: new Date() }, status: "SCHEDULED" }, select: appointmentSelect, orderBy: { startsAt: "asc" }, take: 6 }),
  ]);
  const of = (...statuses: AppointmentStatus[]) => groups.filter((row) => statuses.includes(row.status)).reduce((sum, row) => sum + row._count._all, 0);
  return {
    counts: { total: of("SCHEDULED", "CHECKED_IN", "IN_PROGRESS", "COMPLETED", "CANCELLED", "NO_SHOW"), pending: of("SCHEDULED", "CHECKED_IN", "IN_PROGRESS"), completed: of("COMPLETED"), cancelled: of("CANCELLED"), noShow: of("NO_SHOW") },
    day: day.map(toAppointment), upcoming: upcoming.map(toAppointment),
  };
};

// Builds the dashboard from only the parts this user may see.
export const getDashboard = async (auth: AuthContext, locationId: string | null) => {
  const timezone = locationId ? (await getLocation(auth, locationId)).timezone : auth.timezone;
  const day = today(timezone);
  // Doctors without reporting access see their own calendar.
  const doctorId = auth.doctorId && !can(auth, "reports.view") ? auth.doctorId : undefined;
  const scope: Scope = { auth, locationId, day, range: dateRange(day, day, timezone), doctorId };
  const userLocation = locationScope(auth, locationId);
  const [patients, appointments, activeDoctors, visitsToday, locations] = await Promise.all([
    can(auth, "patients.view") ? prisma.patient.count({ where: { ...patientScope(auth, locationId), archivedAt: null } }) : null,
    can(auth, "appointments.view") ? loadAppointments(scope) : null,
    can(auth, "doctors.view") ? prisma.doctor.count({ where: { organizationId: auth.organizationId, user: { status: "ACTIVE", locations: userLocation ? { some: { locationId: userLocation } } : undefined } } }) : null,
    can(auth, "encounters.view") || can(auth, "reports.view") ? prisma.encounter.count({ where: { ...inScope(scope), doctorId, startedAt: scope.range } }) : null,
    can(auth, "reports.view") ? runReport(auth, "locations", { from: `${day.slice(0, 7)}-01`, to: day, locationId }) : null,
  ]);
  return { date: day, timezone, ownCalendar: Boolean(doctorId), patients, appointments, activeDoctors, visitsToday, locations };
};
