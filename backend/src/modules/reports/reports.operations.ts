import { assertCan, can, locationScope, type AuthContext } from "../../common/auth-context.js";
import { writeAudit } from "../../common/audit.js";
import { toCsv } from "../../common/csv.js";
import { Decimal, sumMoney, toMoney } from "../../common/money.js";
import { dateRange, offsetMinutes } from "../../common/time.js";
import { prisma } from "../../database/prisma.js";
import * as repository from "./reports.repository.js";
import type { ReportKind, ReportQuery } from "./reports.schemas.js";

type Column = { key: string; label: string; type: "text" | "number" | "money" | "percent" | "date" | "datetime" };
type Row = Record<string, string | number | null>;
export type Report = { columns: Column[]; rows: Row[]; totals: Row | null };
type Context = repository.ReportScope & { locationNames: Map<string, string>; financial: boolean };

const text = (key: string, label: string): Column => ({ key, label, type: "text" });
const count = (key: string, label: string): Column => ({ key, label, type: "number" });
const amount = (key: string, label: string): Column => ({ key, label, type: "money" });

// Adds up number and money columns for the last line of a report.
const toReport = (columns: Column[], rows: Row[]): Report => {
  if (rows.length < 2) return { columns, rows, totals: null };
  const totals = columns.map(({ key, type }, index): [string, string | number | null] => {
    if (index === 0) return [key, "Total"];
    if (type === "number") return [key, rows.reduce((sum, row) => sum + Number(row[key] ?? 0), 0)];
    if (type === "money") return [key, toMoney(sumMoney(rows.map((row) => new Decimal(row[key] ?? 0))))];
    return [key, null];
  });
  return { columns, rows, totals: Object.fromEntries(totals) };
};

const percent = (part: number, whole: number): number => (whole ? Math.round((part / whole) * 100) : 0);

type StatusRow = { status: string; _count: { _all: number } };

// Turns grouped status rows into one set of counters.
const countStatuses = (rows: StatusRow[]) => {
  const of = (...statuses: string[]) => rows.filter((row) => statuses.includes(row.status)).reduce((sum, row) => sum + row._count._all, 0);
  const total = rows.reduce((sum, row) => sum + row._count._all, 0);
  return { total, completed: of("COMPLETED"), open: of("SCHEDULED", "CHECKED_IN", "IN_PROGRESS"), cancelled: of("CANCELLED"), noShow: of("NO_SHOW") };
};

const appointmentColumns = [count("total", "Appointments"), count("completed", "Completed"), count("open", "Open"), count("cancelled", "Cancelled"), count("noShow", "No-shows")];

const appointmentReport = async (context: Context): Promise<Report> => {
  const groups = await repository.countAppointments(context, "locationId");
  const rows = context.locationIds.map((id) => ({ location: context.locationNames.get(id) ?? "", ...countStatuses(groups.filter((row) => row.locationId === id)) }));
  return toReport([text("location", "Location"), ...appointmentColumns], rows);
};

const dailyReport = (source: "patients" | "visits", label: string) => async (context: Context): Promise<Report> =>
  toReport([{ key: "day", label: "Date", type: "date" }, count("total", label)], await repository.countByDay(source, context));

const doctorReport = async (context: Context): Promise<Report> => {
  const [appointments, visits, doctors] = await Promise.all([
    repository.countAppointments(context, "doctorId"), repository.countVisits(context, "doctorId"),
    prisma.doctor.findMany({
      where: { organizationId: context.organizationId, user: { locations: { some: { locationId: { in: context.locationIds } } } } },
      select: { id: true, user: { select: { firstName: true, lastName: true } } },
    }),
  ]);
  const rows = doctors.map((doctor) => {
    const statuses = countStatuses(appointments.filter((row) => row.doctorId === doctor.id));
    const seen = visits.find((row) => row.doctorId === doctor.id)?._count._all ?? 0;
    return { doctor: `Dr. ${doctor.user.firstName} ${doctor.user.lastName}`, ...statuses, visits: seen, completion: percent(statuses.completed, statuses.total - statuses.open) };
  });
  return toReport([text("doctor", "Doctor"), ...appointmentColumns, count("visits", "Visits"), { key: "completion", label: "Completion rate", type: "percent" }], rows.sort((a, b) => b.total - a.total));
};

const staffReport = async (context: Context): Promise<Report> => {
  const groups = await repository.countStaffActions(context);
  const users = await prisma.user.findMany({ where: { id: { in: groups.flatMap((row) => row.userId ?? []) } }, select: { id: true, firstName: true, lastName: true, staffProfile: { select: { jobTitle: true } } } });
  const rows = users.map((user) => {
    const group = groups.find((row) => row.userId === user.id);
    return { name: `${user.firstName} ${user.lastName}`, jobTitle: user.staffProfile?.jobTitle ?? null, actions: group?._count._all ?? 0, lastActive: group?._max.createdAt?.toISOString() ?? null };
  });
  return toReport([text("name", "Name"), text("jobTitle", "Job title"), count("actions", "Recorded actions"), { key: "lastActive", label: "Last active", type: "datetime" }], rows.sort((a, b) => b.actions - a.actions));
};

const revenueReport = async (context: Context): Promise<Report> => {
  const groups = await repository.sumInvoices(context);
  const rows = context.locationIds.map((id) => {
    const group = groups.find((row) => row.locationId === id);
    return {
      location: context.locationNames.get(id) ?? "", invoices: group?._count._all ?? 0, subtotal: toMoney(group?._sum.subtotal), discount: toMoney(group?._sum.discount),
      tax: toMoney(group?._sum.tax), total: toMoney(group?._sum.total), balance: toMoney(group?._sum.balance),
    };
  });
  return toReport([text("location", "Location"), count("invoices", "Invoices"), amount("subtotal", "Subtotal"), amount("discount", "Discounts"), amount("tax", "Tax"), amount("total", "Invoiced"), amount("balance", "Outstanding")], rows);
};

const METHOD_LABELS = { CASH: "Cash", CARD: "Card", WALLET: "Mobile wallet", ONLINE: "Online", ADVANCE: "From advance payment", BANK_TRANSFER: "Bank transfer", INSURANCE: "Insurance", OTHER: "Other" } as const;

const paymentReport = async (context: Context): Promise<Report> => {
  const groups = await repository.sumPayments(context, "method");
  const methods = [...new Set(groups.map((row) => row.method))];
  const rows = methods.map((method) => {
    const paid = groups.find((row) => row.method === method && row.kind === "PAYMENT");
    const refunded = groups.find((row) => row.method === method && row.kind === "REFUND");
    const net = (paid?._sum.amount ?? new Decimal(0)).minus(refunded?._sum.amount ?? 0);
    return { method: METHOD_LABELS[method], payments: paid?._count._all ?? 0, received: toMoney(paid?._sum.amount), refunded: toMoney(refunded?._sum.amount), net: toMoney(net) };
  });
  return toReport([text("method", "Method"), count("payments", "Payments"), amount("received", "Received"), amount("refunded", "Refunded"), amount("net", "Net")], rows);
};

// Compares money received with money spent. Advance payments count once, when they arrive.
const profitReport = async (context: Context): Promise<Report> => {
  const { payments, deposits, expenses, payroll } = await repository.sumProfit(context);
  const rows = context.locationIds.map((id) => {
    const paid = sumMoney(payments.filter((row) => row.locationId === id).map((row) => (row._sum.amount ?? new Decimal(0)).times(row.kind === "PAYMENT" ? 1 : -1)));
    const received = paid.plus(deposits.find((row) => row.locationId === id)?._sum.amount ?? 0);
    const spent = expenses.find((row) => row.locationId === id)?._sum.amount ?? new Decimal(0);
    return { location: context.locationNames.get(id) ?? "", received: toMoney(received), expenses: toMoney(spent), profit: toMoney(received.minus(spent)) };
  });
  const pay = toMoney(payroll);
  return toReport([text("location", "Location"), amount("received", "Received"), amount("expenses", "Spent"), amount("profit", "Profit")], payroll ? [...rows, { location: "Paid salaries", received: "0.00", expenses: pay, profit: toMoney(payroll.negated()) }] : rows);
};

// Compares locations. Money columns appear only with financial access.
const locationReport = async (context: Context): Promise<Report> => {
  const [appointments, visits, patients, invoices] = await Promise.all([
    repository.countAppointments(context, "locationId"), repository.countVisits(context, "locationId"), repository.countPatients(context),
    context.financial ? repository.sumInvoices(context) : [],
  ]);
  const rows = context.locationIds.map((id): Row => {
    const { total, completed, noShow } = countStatuses(appointments.filter((row) => row.locationId === id));
    return {
      location: context.locationNames.get(id) ?? "", patients: patients.find((row) => row.locationId === id)?._count._all ?? 0, total, completed, noShow,
      visits: visits.find((row) => row.locationId === id)?._count._all ?? 0,
      ...(context.financial ? { revenue: toMoney(invoices.find((row) => row.locationId === id)?._sum.total) } : {}),
    };
  });
  const columns = [text("location", "Location"), count("patients", "New patients"), count("total", "Appointments"), count("completed", "Completed"), count("noShow", "No-shows"), count("visits", "Visits")];
  return toReport(context.financial ? [...columns, amount("revenue", "Invoiced")] : columns, rows);
};

const REPORTS: Record<ReportKind, (context: Context) => Promise<Report>> = {
  appointments: appointmentReport, patients: dailyReport("patients", "New patients"), visits: dailyReport("visits", "Visits"), doctors: doctorReport,
  staff: staffReport, revenue: revenueReport, payments: paymentReport, profit: profitReport, locations: locationReport,
};

// Runs one report for the chosen dates and permitted locations.
export const runReport = async (auth: AuthContext, kind: ReportKind, query: ReportQuery): Promise<Report> => {
  if (kind === "revenue" || kind === "payments" || kind === "profit") assertCan(auth, "reports.financial");
  if (kind === "staff") assertCan(auth, "users.view");
  const locations = await prisma.location.findMany({ where: { organizationId: auth.organizationId, id: locationScope(auth, query.locationId) }, select: { id: true, name: true }, orderBy: { name: "asc" } });
  const range = dateRange(query.from, query.to, auth.timezone);
  return REPORTS[kind]({
    organizationId: auth.organizationId, locationIds: locations.map((location) => location.id), locationNames: new Map(locations.map((location) => [location.id, location.name])),
    range, allLocations: auth.locationIds === null && !query.locationId, offset: offsetMinutes(range.gte, auth.timezone), financial: can(auth, "reports.financial"),
  });
};

// Exports a report as CSV that Excel opens correctly.
export const exportReport = async (auth: AuthContext, kind: ReportKind, query: ReportQuery): Promise<string> => {
  const { columns, rows, totals } = await runReport(auth, kind, query);
  await writeAudit(prisma, auth, "report.exported", "Report", null, { kind, from: query.from, to: query.to });
  return toCsv([columns.map((column) => column.label), ...[...rows, ...(totals ? [totals] : [])].map((row) => columns.map((column) => row[column.key]))]);
};
