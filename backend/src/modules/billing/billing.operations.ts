import { assertCan, type AuthContext } from "../../common/auth-context.js";
import { writeAudit } from "../../common/audit.js";
import { conflict, invalid, notFound } from "../../common/errors.js";
import { Decimal, roundMoney, sumMoney } from "../../common/money.js";
import { toPage } from "../../common/pagination.js";
import { nextNumber } from "../../common/sequence.js";
import { dateOnly } from "../../common/time.js";
import { inTransaction, prisma } from "../../database/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type { PaymentKind } from "../../generated/prisma/enums.js";
import { getActiveDoctor } from "../appointments/availability.operations.js";
import { getActiveLocation } from "../locations/locations.operations.js";
import { createNotification, findRecipients } from "../notifications/notifications.repository.js";
import { getActivePatient } from "../patients/patients.operations.js";
import { cancelPlan } from "../plans/plans.operations.js";
import * as repository from "./billing.repository.js";
import type { CreateInvoiceInput, InvoiceQuery, PaymentInput, ServiceInput } from "./billing.schemas.js";
import { calculateTotals, settle, toLine, type InvoiceLine } from "./invoice-math.js";

export const listInvoices = async (auth: AuthContext, query: InvoiceQuery) => {
  const { items, total } = await repository.findInvoices(prisma, auth, query);
  return toPage(items, total, query);
};

export const getInvoice = async (auth: AuthContext, id: string) => {
  const invoice = await repository.findInvoice(prisma, auth, id);
  if (!invoice) throw notFound("Invoice");
  return invoice;
};

// Builds invoice lines using prices stored by the clinic.
const buildLines = async (auth: AuthContext, input: CreateInvoiceInput): Promise<InvoiceLine[]> => {
  const services = await prisma.serviceItem.findMany({ where: { id: { in: input.items.map((item) => item.serviceId) }, organizationId: auth.organizationId, isActive: true } });
  const byId = new Map(services.map((service) => [service.id, service]));
  const lines = input.items.map((item) => {
    const service = byId.get(item.serviceId);
    if (!service) throw invalid("A selected service is no longer available.", { items: "Choose an available service" });
    return toLine(service.id, service.name, item.quantity, service.price);
  });
  if (!input.consultationDoctorId) return lines;
  const doctor = await getActiveDoctor(auth, input.consultationDoctorId);
  return [toLine(null, `Consultation - Dr. ${doctor.user.firstName} ${doctor.user.lastName}`, 1, doctor.consultationFee), ...lines];
};

type NewInvoice = { locationId: string; patientId: string; lines: InvoiceLine[]; discount?: Decimal; appointmentId?: string | null; notes?: string | null; dueOn?: string | null };

// Saves an invoice inside a transaction. Every kind of sale goes through here.
export const issueInvoice = async (tx: Prisma.TransactionClient, auth: AuthContext, input: NewInvoice) => {
  const { taxRate } = await tx.organization.findUniqueOrThrow({ where: { id: auth.organizationId }, select: { taxRate: true } });
  const totals = calculateTotals(input.lines, input.discount ?? new Decimal(0), taxRate);
  if (totals.discount.greaterThan(totals.subtotal)) throw invalid("The discount is larger than the subtotal.", { discount: "Discount cannot be more than the subtotal" });
  const invoiceNumber = await nextNumber(tx, auth.organizationId, "invoice");
  const invoice = await tx.invoice.create({
    data: {
      organizationId: auth.organizationId, locationId: input.locationId, patientId: input.patientId, appointmentId: input.appointmentId, invoiceNumber,
      ...totals, ...settle(totals.total, new Decimal(0)), notes: input.notes, dueOn: dateOnly(input.dueOn), createdById: auth.userId, items: { create: input.lines },
    },
    select: { id: true, invoiceNumber: true, total: true },
  });
  await writeAudit(tx, auth, "invoice.created", "Invoice", invoice.id);
  return invoice;
};

// Finds the best discount from the patient's paid-up memberships.
const membershipDiscount = async (organizationId: string, patientId: string): Promise<Decimal> => {
  const plan = await prisma.patientPlan.findFirst({
    where: { organizationId, patientId, expiresOn: { gte: dateOnly(new Date().toISOString().slice(0, 10)) as Date }, plan: { kind: "MEMBERSHIP" }, invoice: { status: "PAID" } },
    orderBy: { plan: { discountPercent: "desc" } }, select: { plan: { select: { discountPercent: true } } },
  });
  return plan?.plan.discountPercent ?? new Decimal(0);
};

// Creates an invoice with totals calculated on the server.
export const createInvoice = async (auth: AuthContext, input: CreateInvoiceInput) => {
  await getActiveLocation(auth, input.locationId);
  await getActivePatient(auth, input.patientId);
  const discount = new Decimal(input.discount);
  if (discount.greaterThan(0)) assertCan(auth, "billing.discount");
  if (input.appointmentId && !(await prisma.appointment.count({ where: { id: input.appointmentId, patientId: input.patientId, locationId: input.locationId } }))) {
    throw invalid("The appointment does not belong to this patient and location.");
  }
  const lines = await buildLines(auth, input);
  const percent = await membershipDiscount(auth.organizationId, input.patientId);
  const memberSaving = roundMoney(sumMoney(lines.map((line) => line.total)).minus(discount).times(percent).dividedBy(100));
  return inTransaction((tx) => issueInvoice(tx, auth, { ...input, lines, discount: discount.plus(memberSaving.greaterThan(0) ? memberSaving : 0) }));
};

// Locks an invoice so two cashiers cannot change its balance together.
export const lockInvoice = async (tx: Prisma.TransactionClient, auth: AuthContext, id: string) => {
  await tx.$queryRaw`SELECT id FROM invoices WHERE id = ${id} FOR UPDATE`;
  const invoice = await tx.invoice.findFirst({ where: { id, ...repository.invoiceScope(auth) } });
  if (!invoice) throw notFound("Invoice");
  if (invoice.status === "VOID") throw conflict("This invoice is void.");
  return invoice;
};

// Tells finance staff about a payment, without naming the patient.
const notifyFinance = async (tx: Prisma.TransactionClient, auth: AuthContext, locationId: string, text: string, invoiceId: string): Promise<void> => {
  const { paymentNotificationsOn } = await tx.organization.findUniqueOrThrow({ where: { id: auth.organizationId }, select: { paymentNotificationsOn: true } });
  if (!paymentNotificationsOn) return;
  const recipients = await findRecipients(tx, auth.organizationId, locationId, "reports.financial", auth.userId);
  for (const userId of recipients) await createNotification(tx, userId, "PAYMENT", text, "Open the invoice for details.", `/billing/${invoiceId}`);
};

// Records a payment or refund once and updates the balance.
export const recordMovement = async (tx: Prisma.TransactionClient, auth: AuthContext, invoiceId: string, kind: PaymentKind, input: PaymentInput & { reason?: string }): Promise<{ id: string }> => {
    const invoice = await lockInvoice(tx, auth, invoiceId);
    const repeated = await tx.payment.findUnique({ where: { requestKey: input.requestKey }, select: { id: true, invoiceId: true, kind: true } });
    if (repeated) {
      if (repeated.invoiceId === invoiceId && repeated.kind === kind) return { id: repeated.id };
      throw conflict("This request was already used. Please refresh.");
    }
    const amount = new Decimal(input.amount);
    const limit = kind === "PAYMENT" ? invoice.balance : invoice.paid;
    if (amount.greaterThan(limit)) {
      const message = kind === "PAYMENT" ? `Amount cannot be more than the balance of ${limit.toFixed(2)}` : `Refund cannot be more than the ${limit.toFixed(2)} paid`;
      throw invalid(message, { amount: message });
    }
    const paid = kind === "PAYMENT" ? invoice.paid.plus(amount) : invoice.paid.minus(amount);
    const payment = await tx.payment.create({
      data: {
        organizationId: auth.organizationId, locationId: invoice.locationId, invoiceId, kind, amount, method: input.method,
        reference: input.reference, reason: input.reason, requestKey: input.requestKey, recordedById: auth.userId,
      },
      select: { id: true },
    });
    await tx.invoice.update({ where: { id: invoiceId }, data: settle(invoice.total, paid) });
    await notifyFinance(tx, auth, invoice.locationId, `${kind === "PAYMENT" ? "Payment" : "Refund"} recorded for ${invoice.invoiceNumber}`, invoiceId);
    await writeAudit(tx, auth, kind === "PAYMENT" ? "payment.recorded" : "refund.recorded", "Invoice", invoiceId, { paymentId: payment.id, amount: input.amount });
    return payment;
};

export const recordPayment = (auth: AuthContext, invoiceId: string, input: PaymentInput) => inTransaction((tx) => recordMovement(tx, auth, invoiceId, "PAYMENT", input));
export const recordRefund = (auth: AuthContext, invoiceId: string, input: PaymentInput & { reason: string }) => inTransaction((tx) => recordMovement(tx, auth, invoiceId, "REFUND", input));

// Voids an unpaid invoice. The record and its number are kept.
export const voidInvoice = (auth: AuthContext, id: string, voidReason: string): Promise<void> =>
  inTransaction(async (tx) => {
    const invoice = await lockInvoice(tx, auth, id);
    if (invoice.paid.greaterThan(0)) throw conflict("Refund the payments before voiding this invoice.");
    await cancelPlan(tx, id);
    await tx.invoice.update({ where: { id }, data: { status: "VOID", voidedAt: new Date(), voidReason, balance: 0 } });
    await writeAudit(tx, auth, "invoice.voided", "Invoice", id);
  });

export const listServices = (auth: AuthContext) =>
  prisma.serviceItem.findMany({ where: { organizationId: auth.organizationId }, omit: { organizationId: true }, orderBy: [{ isActive: "desc" }, { name: "asc" }] });

export const createService = async (auth: AuthContext, input: ServiceInput) => {
  const service = await prisma.serviceItem.create({ data: { ...input, organizationId: auth.organizationId }, select: { id: true } });
  await writeAudit(prisma, auth, "service.created", "ServiceItem", service.id);
  return service;
};

// Updates a service. Existing invoices keep the price they were issued with.
export const updateService = async (auth: AuthContext, id: string, input: ServiceInput): Promise<void> => {
  const service = await prisma.serviceItem.findFirst({ where: { id, organizationId: auth.organizationId } });
  if (!service) throw notFound("Service");
  await prisma.serviceItem.update({ where: { id }, data: input });
  await writeAudit(prisma, auth, "service.updated", "ServiceItem", id, { priceBefore: service.price.toFixed(2), priceAfter: input.price });
};
