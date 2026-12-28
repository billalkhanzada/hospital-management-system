import * as Yup from "yup";
import type { AuthContext } from "../../common/auth-context.js";
import { writeAudit } from "../../common/audit.js";
import { conflict, invalid, notFound } from "../../common/errors.js";
import { Decimal, sumMoney } from "../../common/money.js";
import { nextNumber } from "../../common/sequence.js";
import { addDays, dateOnly, today } from "../../common/time.js";
import { inTransaction, prisma } from "../../database/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { optionalDate, optionalText, requiredId, requiredNumber, requiredText } from "../../validators/fields.js";
import { issueInvoice } from "../billing/billing.operations.js";
import { toLine } from "../billing/invoice-math.js";
import { getActiveLocation } from "../locations/locations.operations.js";
import { getActivePatient, getPatient } from "../patients/patients.operations.js";

export const sellPlanSchema = Yup.object({ planId: requiredId("Package"), locationId: requiredId("Location") });
export const usePlanSchema = Yup.object({ note: optionalText("Note", 255) });
export const estimateSchema = Yup.object({
  locationId: requiredId("Location"), title: requiredText("Title", 150), validUntil: optionalDate("Valid until"),
  items: Yup.array().of(Yup.object({ serviceId: requiredId("Service"), quantity: requiredNumber("Quantity", 1, 999).integer("Enter a whole number"), note: optionalText("Tooth or note", 80) })).min(1, "Add at least one service").max(50).required(),
});

export const listPatientPlans = async (auth: AuthContext, patientId: string) => {
  await getPatient(auth, patientId);
  return prisma.patientPlan.findMany({
    where: { patientId }, omit: { organizationId: true }, orderBy: { createdAt: "desc" },
    include: { plan: { select: { kind: true, name: true, discountPercent: true } }, invoice: { select: { id: true, invoiceNumber: true, status: true } }, uses: { select: { id: true, note: true, createdAt: true }, orderBy: { createdAt: "desc" } } },
  });
};

// Sells a package or membership and issues its invoice.
export const sellPlan = async (auth: AuthContext, patientId: string, input: Yup.InferType<typeof sellPlanSchema>): Promise<{ id: string; invoiceId: string }> => {
  await getActiveLocation(auth, input.locationId);
  await getActivePatient(auth, patientId);
  const plan = await prisma.carePlan.findFirst({ where: { id: input.planId, organizationId: auth.organizationId, isActive: true } });
  if (!plan) throw invalid("This package is no longer sold.", { planId: "Choose an available package" });
  return inTransaction(async (tx) => {
    const invoice = await issueInvoice(tx, auth, { locationId: input.locationId, patientId, lines: [toLine(null, plan.name, 1, plan.price)] });
    const sold = await tx.patientPlan.create({
      data: { organizationId: auth.organizationId, patientId, planId: plan.id, invoiceId: invoice.id, sessionsTotal: plan.sessions, expiresOn: dateOnly(addDays(today(auth.timezone), plan.validDays)) as Date }, select: { id: true },
    });
    await writeAudit(tx, auth, "plan.sold", "Patient", patientId, { patientPlanId: sold.id });
    return { id: sold.id, invoiceId: invoice.id };
  });
};

// Counts one session. The row lock stops two people from using the last one.
export const usePlan = (auth: AuthContext, id: string, note?: string | null): Promise<{ sessionsLeft: number }> =>
  inTransaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM patient_plans WHERE id = ${id} FOR UPDATE`;
    const plan = await tx.patientPlan.findFirst({ where: { id, organizationId: auth.organizationId }, include: { invoice: { select: { paid: true } } } });
    if (!plan) throw notFound("Package");
    await getPatient(auth, plan.patientId, tx);
    if (plan.sessionsTotal === null) throw conflict("A membership has no sessions to count.");
    if (plan.expiresOn < (dateOnly(today(auth.timezone)) as Date)) throw conflict("This package has expired.");
    if (plan.invoice.paid.isZero()) throw conflict("Take a payment for this package before using it.");
    if (plan.sessionsUsed >= plan.sessionsTotal) throw conflict("All sessions of this package are used.");
    await tx.planUse.create({ data: { patientPlanId: id, note, recordedById: auth.userId } });
    await tx.patientPlan.update({ where: { id }, data: { sessionsUsed: { increment: 1 } } });
    await writeAudit(tx, auth, "plan.session_used", "Patient", plan.patientId, { patientPlanId: id });
    return { sessionsLeft: plan.sessionsTotal - plan.sessionsUsed - 1 };
  });

// Removes an unused package when its invoice is voided.
export const cancelPlan = async (tx: Prisma.TransactionClient, invoiceId: string): Promise<void> => {
  const plan = await tx.patientPlan.findUnique({ where: { invoiceId } });
  if (plan?.sessionsUsed) throw conflict("Sessions of this package were already used, so its invoice cannot be voided.");
  if (plan) await tx.patientPlan.delete({ where: { invoiceId } });
};

type EstimateItem = { serviceId: string; description: string; quantity: number; unitPrice: string; total: string };

export const listEstimates = async (auth: AuthContext, patientId: string) => {
  await getPatient(auth, patientId);
  return prisma.estimate.findMany({ where: { patientId }, omit: { organizationId: true }, orderBy: { createdAt: "desc" } });
};

// Prices a treatment plan before any work starts.
export const createEstimate = async (auth: AuthContext, patientId: string, input: Yup.InferType<typeof estimateSchema>) => {
  await getActiveLocation(auth, input.locationId);
  await getActivePatient(auth, patientId);
  const services = await prisma.serviceItem.findMany({ where: { id: { in: input.items.map((item) => item.serviceId) }, organizationId: auth.organizationId, isActive: true } });
  const items = input.items.map(({ serviceId, quantity, note }): EstimateItem => {
    const service = services.find((row) => row.id === serviceId);
    if (!service) throw invalid("A selected service is no longer available.", { items: "Choose an available service" });
    const line = toLine(service.id, note ? `${service.name} (${note})` : service.name, quantity, service.price);
    return { serviceId, description: line.description, quantity, unitPrice: line.unitPrice.toFixed(2), total: line.total.toFixed(2) };
  });
  return inTransaction(async (tx) => {
    const estimateNumber = await nextNumber(tx, auth.organizationId, "estimate");
    const estimate = await tx.estimate.create({
      data: { organizationId: auth.organizationId, locationId: input.locationId, patientId, estimateNumber, title: input.title, items, total: sumMoney(items.map((item) => new Decimal(item.total))), validUntil: dateOnly(input.validUntil), createdById: auth.userId }, select: { id: true, estimateNumber: true },
    });
    await writeAudit(tx, auth, "estimate.created", "Patient", patientId, { estimateId: estimate.id });
    return estimate;
  });
};

const findEstimate = async (tx: Prisma.TransactionClient, auth: AuthContext, id: string) => {
  await tx.$queryRaw`SELECT id FROM estimates WHERE id = ${id} FOR UPDATE`;
  const estimate = await tx.estimate.findFirst({ where: { id, organizationId: auth.organizationId } });
  if (!estimate) throw notFound("Estimate");
  await getPatient(auth, estimate.patientId, tx);
  return estimate;
};

export const setEstimateStatus = (auth: AuthContext, id: string, status: "ACCEPTED" | "DECLINED"): Promise<void> =>
  inTransaction(async (tx) => {
    const estimate = await findEstimate(tx, auth, id);
    if (estimate.status === "INVOICED") throw conflict("This estimate already has an invoice.");
    await tx.estimate.update({ where: { id }, data: { status } });
    await writeAudit(tx, auth, "estimate.updated", "Patient", estimate.patientId, { estimateId: id, status });
  });

// Turns an accepted estimate into an invoice at the prices the patient agreed to.
export const invoiceEstimate = (auth: AuthContext, id: string): Promise<{ invoiceId: string }> =>
  inTransaction(async (tx) => {
    const estimate = await findEstimate(tx, auth, id);
    if (estimate.status !== "ACCEPTED") throw conflict("The patient must accept the estimate first.");
    await getActiveLocation(auth, estimate.locationId, tx);
    const lines = (estimate.items as EstimateItem[]).map((item) => toLine(item.serviceId, item.description, item.quantity, new Decimal(item.unitPrice)));
    const invoice = await issueInvoice(tx, auth, { locationId: estimate.locationId, patientId: estimate.patientId, lines, notes: `Estimate ${estimate.estimateNumber}` });
    await tx.estimate.update({ where: { id }, data: { status: "INVOICED", invoiceId: invoice.id } });
    return { invoiceId: invoice.id };
  });
