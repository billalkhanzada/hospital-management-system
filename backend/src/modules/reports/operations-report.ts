import * as Yup from "yup";
import { locationScope, type AuthContext } from "../../common/auth-context.js";
import { writeAudit } from "../../common/audit.js";
import { toCsv } from "../../common/csv.js";
import { invalid } from "../../common/errors.js";
import { addDays, dateRange, toLocal } from "../../common/time.js";
import { prisma } from "../../database/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { optionalId, requiredDate } from "../../validators/fields.js";
import { getAvailability } from "../appointments/availability.operations.js";

const MAX_DAYS = 92;
const MAX_SLOT_DAYS = 31;

export const operationsQuerySchema = Yup.object({
  from: requiredDate("From date"), to: requiredDate("To date").test("order", "To date must not be before from date", (value, context) => value >= (context.parent.from ?? "")),
  locationId: optionalId("Location"), doctorId: optionalId("Doctor"), visitTypeId: optionalId("Visit type"),
});
type Query = Yup.InferType<typeof operationsQuerySchema>;
type Row = { id: string; locationId: string; title: string; detail: string; at: string | null; link: string | null };
type Context = { auth: AuthContext; query: Query; locationId: string | { in: string[] }; range: { gte: Date; lt: Date } };
type Metric = { label: string; definition: string; load: (context: Context) => Promise<Row[]> };

const person = { select: { firstName: true, lastName: true, patientNumber: true } } as const;
const nameOf = (patient: { firstName: string; lastName: string; patientNumber: string }): string => `${patient.firstName} ${patient.lastName} (${patient.patientNumber})`;
const doctorOf = (doctor: { user: { firstName: string; lastName: string } }): string => `Dr. ${doctor.user.firstName} ${doctor.user.lastName}`;
const doctor = { select: { user: { select: { firstName: true, lastName: true } } } } as const;

// The same visit filters work for every metric that is linked to an appointment.
const appointmentWhere = ({ auth, query, locationId, range }: Context): Prisma.AppointmentWhereInput => ({ organizationId: auth.organizationId, locationId, startsAt: range, doctorId: query.doctorId ?? undefined, visitTypeId: query.visitTypeId ?? undefined });

const loadAppointments = (where: Prisma.AppointmentWhereInput) =>
  prisma.appointment.findMany({ where, orderBy: { startsAt: "asc" }, select: { id: true, locationId: true, startsAt: true, patientId: true, patient: person, doctor } });

const loadVisits = async (context: Context): Promise<Row[]> => {
  const { auth, query, locationId, range } = context;
  const rows = await prisma.encounter.findMany({
    where: { organizationId: auth.organizationId, locationId, startedAt: range, doctorId: query.doctorId ?? undefined, appointment: query.visitTypeId ? { visitTypeId: query.visitTypeId } : undefined },
    orderBy: { startedAt: "asc" }, select: { id: true, locationId: true, startedAt: true, patient: person, doctor },
  });
  return rows.map((row) => ({ id: row.id, locationId: row.locationId, title: nameOf(row.patient), detail: doctorOf(row.doctor), at: row.startedAt.toISOString(), link: `/encounters/${row.id}` }));
};

const loadNoShows = async (context: Context): Promise<Row[]> =>
  (await loadAppointments({ ...appointmentWhere(context), status: "NO_SHOW" })).map((row) => ({ id: row.id, locationId: row.locationId, title: nameOf(row.patient), detail: doctorOf(row.doctor), at: row.startsAt.toISOString(), link: `/patients/${row.patientId}` }));

// Lists bookable times that nobody has taken yet.
const loadOpenSlots = async ({ auth, query, locationId }: Context): Promise<Row[]> => {
  const shifts = await prisma.doctorSchedule.findMany({
    where: { locationId, doctorId: query.doctorId ?? undefined, location: { isActive: true }, doctor: { organizationId: auth.organizationId, user: { status: "ACTIVE" }, OR: query.visitTypeId ? [{ visitTypes: { some: { id: query.visitTypeId } } }, { organization: { visitTypes: { some: { id: query.visitTypeId, doctors: { none: {} } } } } }] : undefined } },
    distinct: ["doctorId", "locationId", "weekday"], select: { weekday: true, doctorId: true, locationId: true, doctor: { select: doctor.select }, location: { select: { timezone: true } } },
  });
  const rows: Row[] = [];
  for (let date = query.from; date <= query.to; date = addDays(date, 1)) {
    const working = shifts.filter((shift) => shift.weekday === new Date(`${date}T00:00:00Z`).getUTCDay() && date >= toLocal(new Date(), shift.location.timezone).date);
    const found = await Promise.all(working.map(async (shift) => {
      const { slots } = await getAvailability(auth, shift.doctorId, { locationId: shift.locationId, date, visitTypeId: query.visitTypeId });
      return slots.map((slot) => ({ id: `${shift.doctorId}-${slot.toISOString()}`, locationId: shift.locationId, title: doctorOf(shift.doctor), detail: "Free", at: slot.toISOString(), link: "/appointments" }));
    }));
    rows.push(...found.flat());
  }
  return rows;
};

const loadLateTasks = async ({ auth, query, locationId, range }: Context): Promise<Row[]> => {
  const until = range.lt < new Date() ? range.lt : new Date();
  const rows = await prisma.task.findMany({
    where: {
      organizationId: auth.organizationId, locationId, status: { in: ["OPEN", "IN_PROGRESS"] }, dueAt: { gte: range.gte, lt: until },
      appointment: query.doctorId || query.visitTypeId ? { doctorId: query.doctorId ?? undefined, visitTypeId: query.visitTypeId ?? undefined } : undefined,
    },
    orderBy: { dueAt: "asc" }, select: { id: true, locationId: true, title: true, dueAt: true, assignedTo: { select: { firstName: true, lastName: true } }, role: { select: { name: true } } },
  });
  return rows.map((row) => ({ id: row.id, locationId: row.locationId, title: row.title, detail: row.assignedTo ? `${row.assignedTo.firstName} ${row.assignedTo.lastName}` : (row.role?.name ?? "Nobody yet"), at: row.dueAt?.toISOString() ?? null, link: `/tasks?open=${row.id}` }));
};

const loadIncompleteIntake = async (context: Context): Promise<Row[]> => {
  const appointments = await loadAppointments({ ...appointmentWhere(context), status: { in: ["SCHEDULED", "CHECKED_IN", "IN_PROGRESS"] }, patient: { patientForms: { some: { kind: "INTAKE", status: { in: ["SENT", "NEEDS_CORRECTION"] } } } } });
  return appointments.map((row) => ({ id: row.id, locationId: row.locationId, title: nameOf(row.patient), detail: doctorOf(row.doctor), at: row.startsAt.toISOString(), link: `/patients/${row.patientId}?tab=forms` }));
};

const loadBillingFixes = async ({ auth, query, locationId, range }: Context): Promise<Row[]> => {
  const rows = await prisma.billingReview.findMany({
    where: { organizationId: auth.organizationId, locationId, status: "NEEDS_FIX", encounter: { startedAt: range, status: "SIGNED", doctorId: query.doctorId ?? undefined, appointment: query.visitTypeId ? { visitTypeId: query.visitTypeId } : undefined } },
    orderBy: { encounter: { startedAt: "asc" } }, select: { encounterId: true, locationId: true, issues: true, encounter: { select: { startedAt: true, patient: person } } },
  });
  return rows.map((row) => ({ id: row.encounterId, locationId: row.locationId, title: nameOf(row.encounter.patient), detail: (row.issues as { text: string }[]).map((issue) => issue.text).join(" "), at: row.encounter.startedAt.toISOString(), link: `/billing/checks?open=${row.encounterId}` }));
};

// One written definition per number. The screen shows the same text.
const METRICS = {
  visits: { label: "Visits", definition: "Visits that a doctor or assistant started in the chosen dates, whether signed or not.", load: loadVisits },
  noShows: { label: "No-shows", definition: "Appointments in the chosen dates that staff marked as no-show.", load: loadNoShows },
  openSlots: { label: "Open slots", definition: `Free bookable start times from now until the last chosen date, inside doctors' working hours. Counted for periods of up to ${MAX_SLOT_DAYS} days.`, load: loadOpenSlots },
  lateTasks: { label: "Late tasks", definition: "Tasks that are still open and whose due time fell in the chosen dates and has passed.", load: loadLateTasks },
  incompleteIntake: { label: "Incomplete intake", definition: "Open appointments in the chosen dates whose patient still has a form to fill in or correct.", load: loadIncompleteIntake },
  billingFixes: { label: "Waiting for billing fixes", definition: "Signed visits in the chosen dates that failed the billing check and are not on hold.", load: loadBillingFixes },
} satisfies Record<string, Metric>;
export type MetricKey = keyof typeof METRICS;
export const METRIC_KEYS = Object.keys(METRICS) as MetricKey[];

const toContext = async (auth: AuthContext, query: Query) => {
  const days = (Date.parse(query.to) - Date.parse(query.from)) / 86_400_000 + 1;
  if (days > MAX_DAYS) throw invalid(`Choose at most ${MAX_DAYS} days.`, { to: `Choose at most ${MAX_DAYS} days` });
  const locations = await prisma.location.findMany({ where: { organizationId: auth.organizationId, id: locationScope(auth, query.locationId) }, select: { id: true, name: true }, orderBy: { name: "asc" } });
  return { locations, days, context: { auth, query, locationId: { in: locations.map((location) => location.id) }, range: dateRange(query.from, query.to, auth.timezone) } };
};

// Compares locations. Each number is the length of the list behind it, so both always agree.
export const runOperationsReport = async (auth: AuthContext, query: Query) => {
  const { locations, days, context } = await toContext(auth, query);
  const lists = await Promise.all(METRIC_KEYS.map(async (key) => (key === "openSlots" && days > MAX_SLOT_DAYS ? null : METRICS[key].load(context))));
  const metrics = METRIC_KEYS.map((key, index) => ({ key, label: METRICS[key].label, definition: METRICS[key].definition, total: lists[index]?.length ?? null }));
  const rows = locations.map((location) => ({ location, values: Object.fromEntries(METRIC_KEYS.map((key, index) => [key, lists[index]?.filter((row) => row.locationId === location.id).length ?? null])) }));
  return { metrics, rows };
};

// Opens the list behind one number.
export const listMetric = async (auth: AuthContext, key: MetricKey, query: Query) => {
  const { context, days } = await toContext(auth, query);
  if (key === "openSlots" && days > MAX_SLOT_DAYS) throw invalid(`Choose at most ${MAX_SLOT_DAYS} days to see open slots.`);
  const items = await METRICS[key].load(context);
  return { label: METRICS[key].label, definition: METRICS[key].definition, total: items.length, items };
};

export const exportOperations = async (auth: AuthContext, query: Query): Promise<string> => {
  const { metrics, rows } = await runOperationsReport(auth, query);
  await writeAudit(prisma, auth, "report.exported", "Report", null, { kind: "operations", from: query.from, to: query.to });
  return toCsv([["Location", ...metrics.map((metric) => metric.label)], ...rows.map((row) => [row.location.name, ...metrics.map(({ key }) => row.values[key])]), ["Total", ...metrics.map((metric) => metric.total)]]);
};

export const exportMetric = async (auth: AuthContext, key: MetricKey, query: Query): Promise<string> => {
  const { items } = await listMetric(auth, key, query);
  await writeAudit(prisma, auth, "report.exported", "Report", null, { kind: key, from: query.from, to: query.to });
  return toCsv([["Name", "Detail", "Time (UTC)"], ...items.map((item) => [item.title, item.detail, item.at])]);
};
