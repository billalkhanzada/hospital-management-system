import { locationScope, type AuthContext } from "../../common/auth-context.js";
import { writeAudit } from "../../common/audit.js";
import { conflict, invalid, notFound } from "../../common/errors.js";
import { Decimal, sumMoney } from "../../common/money.js";
import { toPage, toSkipTake } from "../../common/pagination.js";
import { dateOnly } from "../../common/time.js";
import { inTransaction, prisma, type Db } from "../../database/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { getInvoice, lockInvoice, recordMovement } from "../billing/billing.operations.js";
import { getActiveLocation } from "../locations/locations.operations.js";
import { getActivePatient, getPatient } from "../patients/patients.operations.js";
import type { DepositInput, ExpenseInput, ExpenseQuery } from "./finance.schemas.js";

// Loads everything attached to one invoice beside its payments.
export const getInvoiceExtras = async (auth: AuthContext, invoiceId: string) => {
  await getInvoice(auth, invoiceId);
  const [installments, claims, transfers] = await Promise.all([
    prisma.installment.findMany({ where: { invoiceId }, orderBy: { dueOn: "asc" } }),
    prisma.claim.findMany({ where: { invoiceId }, omit: { organizationId: true }, include: { insurer: { select: { name: true } } }, orderBy: { createdAt: "desc" } }),
    prisma.transferClaim.findMany({ where: { invoiceId }, omit: { organizationId: true }, orderBy: { createdAt: "desc" } }),
  ]);
  return { installments, claims, transfers };
};

// Splits the open balance into dated parts. Payments fill the earliest part first.
export const setInstallments = (auth: AuthContext, invoiceId: string, parts: { dueOn: string; amount: string }[]): Promise<void> =>
  inTransaction(async (tx) => {
    const invoice = await lockInvoice(tx, auth, invoiceId);
    const planned = sumMoney(parts.map((part) => new Decimal(part.amount)));
    if (!planned.equals(invoice.total)) throw invalid(`The installments must add up to ${invoice.total.toFixed(2)}.`, { parts: `The installments must add up to ${invoice.total.toFixed(2)}` });
    await tx.installment.deleteMany({ where: { invoiceId } });
    await tx.installment.createMany({ data: parts.map((part) => ({ invoiceId, amount: part.amount, dueOn: dateOnly(part.dueOn) as Date })) });
    await writeAudit(tx, auth, "invoice.installments_set", "Invoice", invoiceId, { parts: parts.length });
  });

const creditBalance = async (db: Db, patientId: string): Promise<Decimal> =>
  (await db.creditEntry.aggregate({ where: { patientId }, _sum: { amount: true } }))._sum.amount ?? new Decimal(0);

export const getCredit = async (auth: AuthContext, patientId: string) => {
  await getPatient(auth, patientId);
  const [balance, entries] = await Promise.all([creditBalance(prisma, patientId), prisma.creditEntry.findMany({ where: { patientId }, omit: { organizationId: true, requestKey: true }, orderBy: { createdAt: "desc" }, take: 100 })]);
  return { balance: balance.toFixed(2), entries };
};

type CreditChange = { patientId: string; locationId: string; amount: Decimal; requestKey: string; method?: DepositInput["method"]; invoiceId?: string; note?: string | null };

// Changes a patient's advance balance once. It can never go below zero.
const changeCredit = async (tx: Prisma.TransactionClient, auth: AuthContext, change: CreditChange): Promise<void> => {
  await tx.$queryRaw`SELECT id FROM patients WHERE id = ${change.patientId} FOR UPDATE`;
  if (await tx.creditEntry.findUnique({ where: { requestKey: change.requestKey } })) throw conflict("This request was already saved. Please refresh.");
  const balance = await creditBalance(tx, change.patientId);
  if (balance.plus(change.amount).lessThan(0)) throw invalid(`Only ${balance.toFixed(2)} is available.`, { amount: `Only ${balance.toFixed(2)} is available` });
  await tx.creditEntry.create({ data: { ...change, organizationId: auth.organizationId, recordedById: auth.userId } });
  await writeAudit(tx, auth, "credit.changed", "Patient", change.patientId, { amount: change.amount.toFixed(2) });
};

export const changeDeposit = async (auth: AuthContext, patientId: string, { kind, amount, ...input }: DepositInput): Promise<void> => {
  await getActiveLocation(auth, input.locationId);
  await getActivePatient(auth, patientId);
  await inTransaction((tx) => changeCredit(tx, auth, { ...input, patientId, amount: new Decimal(amount).times(kind === "DEPOSIT" ? 1 : -1) }));
};

// Pays an invoice from money the patient paid in advance.
export const payFromCredit = (auth: AuthContext, invoiceId: string, input: { amount: string; requestKey: string }): Promise<{ id: string }> =>
  inTransaction(async (tx) => {
    const invoice = await lockInvoice(tx, auth, invoiceId);
    await changeCredit(tx, auth, { patientId: invoice.patientId, locationId: invoice.locationId, invoiceId, amount: new Decimal(input.amount).negated(), requestKey: input.requestKey });
    return recordMovement(tx, auth, invoiceId, "PAYMENT", { ...input, method: "ADVANCE" });
  });

export const listExpenses = async (auth: AuthContext, query: ExpenseQuery) => {
  const where: Prisma.ExpenseWhereInput = {
    organizationId: auth.organizationId, locationId: locationScope(auth, query.locationId), category: query.category, voidedAt: null, spentOn: { gte: dateOnly(query.from) ?? undefined, lte: dateOnly(query.to) ?? undefined },
  };
  const [items, total, sum] = await Promise.all([
    prisma.expense.findMany({ where, omit: { organizationId: true }, include: { location: { select: { id: true, name: true } } }, orderBy: [{ spentOn: "desc" }, { createdAt: "desc" }], ...toSkipTake(query) }),
    prisma.expense.count({ where }), prisma.expense.aggregate({ where, _sum: { amount: true } }),
  ]);
  return { ...toPage(items, total, query), sum: (sum._sum.amount ?? new Decimal(0)).toFixed(2) };
};

export const createExpense = async (auth: AuthContext, input: ExpenseInput) => {
  await getActiveLocation(auth, input.locationId);
  const expense = await prisma.expense.create({ data: { ...input, spentOn: dateOnly(input.spentOn) as Date, organizationId: auth.organizationId, recordedById: auth.userId }, select: { id: true } });
  await writeAudit(prisma, auth, "expense.recorded", "Expense", expense.id, { amount: input.amount });
  return expense;
};

// Removes an expense from totals. The record itself is kept.
export const voidExpense = async (auth: AuthContext, id: string): Promise<void> => {
  const changed = await prisma.expense.updateMany({ where: { id, organizationId: auth.organizationId, locationId: locationScope(auth), voidedAt: null }, data: { voidedAt: new Date() } });
  if (!changed.count) throw notFound("Expense");
  await writeAudit(prisma, auth, "expense.voided", "Expense", id);
};

export const listTransfers = (auth: AuthContext) =>
  prisma.transferClaim.findMany({
    where: { organizationId: auth.organizationId, status: "PENDING", invoice: { locationId: locationScope(auth) } }, omit: { organizationId: true }, orderBy: { createdAt: "asc" }, take: 200,
    include: { invoice: { select: { id: true, invoiceNumber: true, balance: true, patient: { select: { id: true, firstName: true, lastName: true, patientNumber: true } } } } },
  });

// Confirms a mobile wallet payment after staff saw the money arrive.
export const reviewTransfer = (auth: AuthContext, id: string, isConfirmed: boolean): Promise<void> =>
  inTransaction(async (tx) => {
    const claim = await tx.transferClaim.findFirst({ where: { id, organizationId: auth.organizationId } });
    if (!claim) throw notFound("Transfer");
    await lockInvoice(tx, auth, claim.invoiceId);
    const changed = await tx.transferClaim.updateMany({ where: { id, status: "PENDING" }, data: { status: isConfirmed ? "CONFIRMED" : "REJECTED", reviewedById: auth.userId } });
    if (!changed.count) throw conflict("Someone already checked this transfer. Please refresh.");
    if (isConfirmed) await recordMovement(tx, auth, claim.invoiceId, "PAYMENT", { amount: claim.amount.toFixed(2), method: "WALLET", reference: claim.reference, requestKey: claim.id });
    await writeAudit(tx, auth, isConfirmed ? "transfer.confirmed" : "transfer.rejected", "Invoice", claim.invoiceId, { transferId: id });
  });
