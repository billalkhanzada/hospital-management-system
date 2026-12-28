import { assertCan, type AuthContext } from "../../common/auth-context.js";
import { writeAudit } from "../../common/audit.js";
import { conflict, invalid, notFound } from "../../common/errors.js";
import { Decimal } from "../../common/money.js";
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
  const { taxRate } = await prisma.organization.findUniqueOrThrow({ where: { id: auth.organizationId }, select: { taxRate: true } });
  const totals = calculateTotals(lines, discount, taxRate);
  if (discount.greaterThan(totals.subtotal)) throw invalid("The discount is larger than the subtotal.", { discount: "Discount cannot be more than the subtotal" });
  return inTransaction(async (tx) => {
    const invoiceNumber = await nextNumber(tx, auth.organizationId, "invoice");
    const invoice = await tx.invoice.create({
      data: {
        organizationId: auth.organizationId, locationId: input.locationId, patientId: input.patientId, appointmentId: input.appointmentId, invoiceNumber,
        ...totals, ...settle(totals.total, new Decimal(0)), notes: input.notes, dueOn: dateOnly(input.dueOn), createdById: auth.userId, items: { create: lines },
      },
      select: { id: true, invoiceNumber: true },
    });
    await writeAudit(tx, auth, "invoice.created", "Invoice", invoice.id);
    return invoice;
  });
};

// Locks an invoice so two cashiers cannot change its balance together.
const lockInvoice = async (tx: Prisma.TransactionClient, auth: AuthContext, id: string) => {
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
const recordMovement = (auth: AuthContext, invoiceId: string, kind: PaymentKind, input: PaymentInput & { reason?: string }): Promise<{ id: string }> =>
  inTransaction(async (tx) => {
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
  });

export const recordPayment = (auth: AuthContext, invoiceId: string, input: PaymentInput) => recordMovement(auth, invoiceId, "PAYMENT", input);
export const recordRefund = (auth: AuthContext, invoiceId: string, input: PaymentInput & { reason: string }) => recordMovement(auth, invoiceId, "REFUND", input);

// Voids an unpaid invoice. The record and its number are kept.
export const voidInvoice = (auth: AuthContext, id: string, voidReason: string): Promise<void> =>
  inTransaction(async (tx) => {
    const invoice = await lockInvoice(tx, auth, id);
    if (invoice.paid.greaterThan(0)) throw conflict("Refund the payments before voiding this invoice.");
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
