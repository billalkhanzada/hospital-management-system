import type { AuthContext } from "../../common/auth-context.js";
import { writeAudit } from "../../common/audit.js";
import { conflict, notFound } from "../../common/errors.js";
import { Decimal, roundMoney, sumMoney } from "../../common/money.js";
import { addDays, dateRange, today } from "../../common/time.js";
import { inTransaction, prisma } from "../../database/prisma.js";
import { Prisma } from "../../generated/prisma/client.js";

export type PayrollLine = { userId: string; name: string; salary: string; commissionPercent: string; commissionBase: string; commission: string; adjustment: string; total: string };

export const listPay = (auth: AuthContext) =>
  prisma.user.findMany({
    where: { organizationId: auth.organizationId, status: "ACTIVE" }, orderBy: { firstName: "asc" },
    select: { id: true, firstName: true, lastName: true, staffProfile: { select: { jobTitle: true, monthlySalary: true } }, doctor: { select: { commissionPercent: true } } },
  });

export const savePay = async (auth: AuthContext, userId: string, input: { monthlySalary: string; commissionPercent: number }): Promise<void> => {
  const user = await prisma.user.findFirst({ where: { id: userId, organizationId: auth.organizationId }, select: { doctor: { select: { id: true } } } });
  if (!user) throw notFound("Staff member");
  await inTransaction(async (tx) => {
    await tx.staffProfile.upsert({ where: { userId }, create: { userId, monthlySalary: input.monthlySalary }, update: { monthlySalary: input.monthlySalary } });
    if (user.doctor) await tx.doctor.update({ where: { id: user.doctor.id }, data: { commissionPercent: input.commissionPercent } });
    await writeAudit(tx, auth, "payroll.pay_changed", "User", userId);
  });
};

// Adds up what each doctor's patients paid in the month, without tax and after refunds.
const loadCommissionBases = async (auth: AuthContext, month: string): Promise<Map<string, Decimal>> => {
  const nextMonth = addDays(`${month}-01`, 31).slice(0, 7);
  const payments = await prisma.payment.findMany({
    where: { organizationId: auth.organizationId, createdAt: dateRange(`${month}-01`, addDays(`${nextMonth}-01`, -1), auth.timezone), invoice: { appointmentId: { not: null } } },
    select: { kind: true, amount: true, invoice: { select: { subtotal: true, discount: true, total: true, appointment: { select: { doctorId: true } } } } },
  });
  return payments.reduce((bases, { kind, amount, invoice }) => {
    if (!invoice.appointment || invoice.total.isZero()) return bases;
    const share = amount.times(invoice.subtotal.minus(invoice.discount)).dividedBy(invoice.total).times(kind === "PAYMENT" ? 1 : -1);
    return bases.set(invoice.appointment.doctorId, (bases.get(invoice.appointment.doctorId) ?? new Decimal(0)).plus(share));
  }, new Map<string, Decimal>());
};

export const listPayroll = (auth: AuthContext) => prisma.payrollRun.findMany({ where: { organizationId: auth.organizationId }, omit: { organizationId: true }, orderBy: { month: "desc" }, take: 36 });

// Prepares pay for a finished month: salary plus the doctor's share of collected fees.
export const createPayroll = async (auth: AuthContext, month: string): Promise<{ id: string }> => {
  if (month >= today(auth.timezone).slice(0, 7)) throw conflict("Payroll can be prepared after the month has ended.");
  const [people, bases, doctors] = await Promise.all([listPay(auth), loadCommissionBases(auth, month), prisma.doctor.findMany({ where: { organizationId: auth.organizationId }, select: { id: true, userId: true } })]);
  const lines = people.map((person): PayrollLine => {
    const doctorId = doctors.find((doctor) => doctor.userId === person.id)?.id;
    const base = roundMoney((doctorId && bases.get(doctorId)) || new Decimal(0));
    const salary = person.staffProfile?.monthlySalary ?? new Decimal(0);
    const percent = person.doctor?.commissionPercent ?? new Decimal(0);
    const commission = roundMoney(base.times(percent).dividedBy(100));
    return { userId: person.id, name: `${person.firstName} ${person.lastName}`, salary: salary.toFixed(2), commissionPercent: percent.toFixed(2), commissionBase: base.toFixed(2), commission: commission.toFixed(2), adjustment: "0.00", total: salary.plus(commission).toFixed(2) };
  }).filter((line) => Number(line.total) !== 0);
  if (!lines.length) throw conflict("Enter salaries or commissions first.");
  const run = await prisma.payrollRun.create({ data: { organizationId: auth.organizationId, month, lines, total: sumMoney(lines.map((line) => new Decimal(line.total))), createdById: auth.userId }, select: { id: true } }).catch((error: unknown) => {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") throw conflict("Payroll for this month already exists.");
    throw error;
  });
  await writeAudit(prisma, auth, "payroll.prepared", "PayrollRun", run.id, { month });
  return run;
};

const lockDraft = async (tx: Prisma.TransactionClient, auth: AuthContext, id: string) => {
  await tx.$queryRaw`SELECT id FROM payroll_runs WHERE id = ${id} FOR UPDATE`;
  const run = await tx.payrollRun.findFirst({ where: { id, organizationId: auth.organizationId } });
  if (!run) throw notFound("Payroll");
  if (run.status === "PAID") throw conflict("This payroll is already paid and cannot change.");
  return run;
};

// Saves bonuses and deductions while the payroll is a draft.
export const adjustPayroll = (auth: AuthContext, id: string, changes: { userId: string; adjustment: string }[]): Promise<void> =>
  inTransaction(async (tx) => {
    const run = await lockDraft(tx, auth, id);
    const lines = (run.lines as PayrollLine[]).map((line) => {
      const adjustment = new Decimal(changes.find((change) => change.userId === line.userId)?.adjustment ?? line.adjustment);
      const total = new Decimal(line.salary).plus(line.commission).plus(adjustment);
      if (total.lessThan(0)) throw conflict(`The pay for ${line.name} would be below zero.`);
      return { ...line, adjustment: adjustment.toFixed(2), total: total.toFixed(2) };
    });
    await tx.payrollRun.update({ where: { id }, data: { lines, total: sumMoney(lines.map((line) => new Decimal(line.total))) } });
    await writeAudit(tx, auth, "payroll.adjusted", "PayrollRun", id);
  });

export const payPayroll = (auth: AuthContext, id: string): Promise<void> =>
  inTransaction(async (tx) => {
    await lockDraft(tx, auth, id);
    await tx.payrollRun.update({ where: { id }, data: { status: "PAID", paidAt: new Date() } });
    await writeAudit(tx, auth, "payroll.paid", "PayrollRun", id);
  });

export const deletePayroll = (auth: AuthContext, id: string): Promise<void> =>
  inTransaction(async (tx) => {
    const run = await lockDraft(tx, auth, id);
    await tx.payrollRun.delete({ where: { id } });
    await writeAudit(tx, auth, "payroll.draft_removed", "PayrollRun", id, { month: run.month });
  });
