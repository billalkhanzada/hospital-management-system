import * as Yup from "yup";
import { locationScope, type AuthContext } from "../../common/auth-context.js";
import { writeAudit } from "../../common/audit.js";
import { conflict, invalid, notFound } from "../../common/errors.js";
import { Decimal } from "../../common/money.js";
import { pageFields, toPage, toSkipTake } from "../../common/pagination.js";
import { dateOnly } from "../../common/time.js";
import { inTransaction, prisma } from "../../database/prisma.js";
import { ClaimStatus } from "../../generated/prisma/enums.js";
import { choice, optionalDate, optionalId, optionalText, requiredId, requiredNumber, requiredText } from "../../validators/fields.js";
import { lockInvoice, recordMovement } from "../billing/billing.operations.js";
import { positiveMoney } from "../billing/billing.schemas.js";
import { patientChanged } from "../billing-checks/check-visit.js";
import { getActivePatient, getPatient } from "../patients/patients.operations.js";

export const policySchema = Yup.object({ insurerId: requiredId("Insurer"), policyNumber: requiredText("Policy number", 60), coveragePercent: requiredNumber("Coverage", 1, 100), expiresOn: optionalDate("Expiry date") });
export const claimQuerySchema = Yup.object({ ...pageFields, status: choice(ClaimStatus, "Status"), insurerId: optionalId("Insurer"), locationId: optionalId("Location") });
export const claimSchema = Yup.object({ policyId: requiredId("Policy"), amount: positiveMoney });
export const claimStatusSchema = Yup.object({ status: choice(["SUBMITTED", "APPROVED", "PAID", "REJECTED"] as const, "Status").required("Status is required"), reference: optionalText("Reference", 100), note: optionalText("Note", 255) });

export const listPolicies = async (auth: AuthContext, patientId: string) => {
  await getPatient(auth, patientId);
  return prisma.insurancePolicy.findMany({ where: { patientId }, include: { insurer: { select: { id: true, name: true } } } });
};

// Saves the policy a patient has with one insurer.
export const savePolicy = async (auth: AuthContext, patientId: string, input: Yup.InferType<typeof policySchema>): Promise<void> => {
  await getActivePatient(auth, patientId);
  if (!(await prisma.insurer.count({ where: { id: input.insurerId, organizationId: auth.organizationId, isActive: true } }))) throw invalid("Choose a listed insurer.", { insurerId: "Choose a listed insurer" });
  const data = { ...input, expiresOn: dateOnly(input.expiresOn) };
  await prisma.insurancePolicy.upsert({ where: { patientId_insurerId: { patientId, insurerId: input.insurerId } }, create: { ...data, patientId }, update: data });
  await writeAudit(prisma, auth, "insurance.policy_saved", "Patient", patientId);
  await inTransaction((tx) => patientChanged(tx, auth, patientId));
};

export const listClaims = async (auth: AuthContext, query: Yup.InferType<typeof claimQuerySchema>) => {
  const where = { organizationId: auth.organizationId, status: query.status, insurerId: query.insurerId ?? undefined, invoice: { locationId: locationScope(auth, query.locationId) } };
  const [items, total] = await Promise.all([
    prisma.claim.findMany({
      where, omit: { organizationId: true }, orderBy: { createdAt: "desc" }, ...toSkipTake(query),
      include: { insurer: { select: { id: true, name: true } }, invoice: { select: { id: true, invoiceNumber: true, patient: { select: { id: true, firstName: true, lastName: true, patientNumber: true } } } } },
    }),
    prisma.claim.count({ where }),
  ]);
  return toPage(items, total, query);
};

// Opens a claim for part of an invoice. Open claims together never exceed what is owed.
export const createClaim = (auth: AuthContext, invoiceId: string, input: Yup.InferType<typeof claimSchema>): Promise<{ id: string }> =>
  inTransaction(async (tx) => {
    const invoice = await lockInvoice(tx, auth, invoiceId);
    const policy = await tx.insurancePolicy.findFirst({ where: { id: input.policyId, patientId: invoice.patientId } });
    if (!policy) throw invalid("Choose one of the patient's policies.", { policyId: "Choose one of the patient's policies" });
    if (policy.expiresOn && policy.expiresOn < new Date(invoice.createdAt.toISOString().slice(0, 10))) throw conflict("This policy had expired when the invoice was made.");
    const open = await tx.claim.aggregate({ where: { invoiceId, status: { in: ["DRAFT", "SUBMITTED", "APPROVED"] } }, _sum: { amount: true } });
    const limit = invoice.balance.minus(open._sum.amount ?? 0);
    if (new Decimal(input.amount).greaterThan(limit)) throw invalid(`At most ${limit.toFixed(2)} can be claimed.`, { amount: `At most ${limit.toFixed(2)} can be claimed` });
    const claim = await tx.claim.create({ data: { organizationId: auth.organizationId, invoiceId, insurerId: policy.insurerId, policyNumber: policy.policyNumber, amount: input.amount }, select: { id: true } });
    await writeAudit(tx, auth, "claim.created", "Invoice", invoiceId, { claimId: claim.id });
    return claim;
  });

const FROM: Record<"SUBMITTED" | "APPROVED" | "PAID" | "REJECTED", ClaimStatus[]> = { SUBMITTED: ["DRAFT"], APPROVED: ["SUBMITTED"], PAID: ["SUBMITTED", "APPROVED"], REJECTED: ["DRAFT", "SUBMITTED", "APPROVED"] };

// Moves a claim forward. A paid claim also records the payment on the invoice.
export const setClaimStatus = (auth: AuthContext, id: string, input: Yup.InferType<typeof claimStatusSchema>): Promise<void> =>
  inTransaction(async (tx) => {
    const claim = await tx.claim.findFirst({ where: { id, organizationId: auth.organizationId } });
    if (!claim) throw notFound("Claim");
    await lockInvoice(tx, auth, claim.invoiceId);
    const changed = await tx.claim.updateMany({ where: { id, status: { in: FROM[input.status] } }, data: { status: input.status, reference: input.reference ?? undefined, note: input.note ?? undefined } });
    if (!changed.count) throw conflict("This claim can no longer be changed that way. Please refresh.");
    if (input.status === "PAID") await recordMovement(tx, auth, claim.invoiceId, "PAYMENT", { amount: claim.amount.toFixed(2), method: "INSURANCE", reference: input.reference, requestKey: claim.id });
    await writeAudit(tx, auth, "claim.updated", "Invoice", claim.invoiceId, { claimId: id, status: input.status });
  });
