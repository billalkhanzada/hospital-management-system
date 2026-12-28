import { prisma } from "../../database/prisma.js";
import { Prisma } from "../../generated/prisma/client.js";

export type ReportScope = {
  organizationId: string;
  locationIds: string[];
  range: { gte: Date; lt: Date };
  // Minutes ahead of UTC, used to group rows by local day.
  offset: number;
  allLocations: boolean;
};

const DAILY_SOURCES = {
  patients: { table: Prisma.raw("patients"), date: Prisma.raw("createdAt") },
  visits: { table: Prisma.raw("encounters"), date: Prisma.raw("startedAt") },
} as const;

// Counts rows per local day. An empty location list matches nothing.
export const countByDay = async (source: keyof typeof DAILY_SOURCES, scope: ReportScope): Promise<{ day: string; total: number }[]> => {
  if (!scope.locationIds.length) return [];
  const { table, date } = DAILY_SOURCES[source];
  const rows = await prisma.$queryRaw<{ day: string; total: bigint }[]>`
    SELECT DATE_FORMAT(DATE_ADD(${date}, INTERVAL ${scope.offset} MINUTE), '%Y-%m-%d') AS day, COUNT(*) AS total
    FROM ${table}
    WHERE organizationId = ${scope.organizationId} AND locationId IN (${Prisma.join(scope.locationIds)})
      AND ${date} >= ${scope.range.gte} AND ${date} < ${scope.range.lt}
    GROUP BY day ORDER BY day`;
  return rows.map((row) => ({ day: row.day, total: Number(row.total) }));
};

const inScope = (scope: ReportScope) => ({ organizationId: scope.organizationId, locationId: { in: scope.locationIds } });

export const countAppointments = (scope: ReportScope, by: "locationId" | "doctorId") =>
  prisma.appointment.groupBy({ by: [by, "status"], where: { ...inScope(scope), startsAt: scope.range }, _count: { _all: true } });

export const countVisits = (scope: ReportScope, by: "locationId" | "doctorId") =>
  prisma.encounter.groupBy({ by: [by], where: { ...inScope(scope), startedAt: scope.range }, _count: { _all: true } });

export const countPatients = (scope: ReportScope) =>
  prisma.patient.groupBy({ by: ["locationId"], where: { ...inScope(scope), createdAt: scope.range }, _count: { _all: true } });

export const sumInvoices = (scope: ReportScope) =>
  prisma.invoice.groupBy({
    by: ["locationId"], where: { ...inScope(scope), createdAt: scope.range, status: { not: "VOID" } },
    _count: { _all: true }, _sum: { subtotal: true, discount: true, tax: true, total: true, balance: true },
  });

export const sumPayments = (scope: ReportScope, by: "method" | "locationId") =>
  prisma.payment.groupBy({ by: [by, "kind"], where: { ...inScope(scope), createdAt: scope.range }, _count: { _all: true }, _sum: { amount: true } });

// Counts audited actions for people who work at the selected locations.
export const countStaffActions = (scope: ReportScope) =>
  prisma.auditLog.groupBy({
    by: ["userId"], where: { organizationId: scope.organizationId, createdAt: scope.range, user: { locations: { some: { locationId: { in: scope.locationIds } } } } },
    _count: { _all: true }, _max: { createdAt: true },
  });

// Loads every part of the profit report. Salaries belong to the whole clinic, not to one location.
export const sumProfit = async (scope: ReportScope) => {
  const [payments, deposits, expenses, payroll] = await Promise.all([
    prisma.payment.groupBy({ by: ["locationId", "kind"], where: { ...inScope(scope), createdAt: scope.range, method: { not: "ADVANCE" } }, _sum: { amount: true } }),
    prisma.creditEntry.groupBy({ by: ["locationId"], where: { ...inScope(scope), createdAt: scope.range, invoiceId: null }, _sum: { amount: true } }),
    prisma.expense.groupBy({ by: ["locationId"], where: { ...inScope(scope), voidedAt: null, spentOn: { gte: new Date(scope.range.gte.getTime() + scope.offset * 60_000), lt: new Date(scope.range.lt.getTime() + scope.offset * 60_000) } }, _sum: { amount: true } }),
    scope.allLocations ? prisma.payrollRun.aggregate({ where: { organizationId: scope.organizationId, status: "PAID", paidAt: scope.range }, _sum: { total: true } }) : null,
  ]);
  return { payments, deposits, expenses, payroll: payroll?._sum.total ?? null };
};
