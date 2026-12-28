import { Logger } from "@nestjs/common";
import { systemAuth } from "../../common/auth-context.js";
import { appError, conflict, notFound } from "../../common/errors.js";
import { Decimal } from "../../common/money.js";
import { env } from "../../config/env.js";
import { inTransaction, prisma } from "../../database/prisma.js";
import { recordMovement } from "../billing/billing.operations.js";
import { findConnection } from "../connections/connections.operations.js";
import { createNotification, findRecipients } from "../notifications/notifications.repository.js";
import { stripeRequest, toMinorUnits, type StripeEvent } from "./stripe.js";

const logger = new Logger("Payments");

// Opens a Stripe page where the patient pays the open balance by card.
export const startCheckout = async (organizationId: string, invoiceId: string): Promise<{ url: string }> => {
  const [stripe, invoice] = await Promise.all([
    findConnection(organizationId, "STRIPE"),
    prisma.invoice.findFirst({ where: { id: invoiceId, organizationId, status: { in: ["ISSUED", "PARTIALLY_PAID"] } }, include: { organization: { select: { currency: true, name: true } } } }),
  ]);
  if (!stripe) throw conflict("Card payments are not connected. Please pay at the clinic.");
  if (!invoice) throw notFound("Open invoice");
  const { currency, name } = invoice.organization;
  const session = await stripeRequest(stripe.secretKey, "POST", "/v1/checkout/sessions", {
    mode: "payment", success_url: `${env.WEB_ORIGIN}/portal?paid=1`, cancel_url: `${env.WEB_ORIGIN}/portal`, client_reference_id: invoice.id, "payment_method_types[0]": "card",
    "line_items[0][quantity]": "1", "line_items[0][price_data][currency]": currency.toLowerCase(), "line_items[0][price_data][unit_amount]": String(toMinorUnits(invoice.balance, currency)), "line_items[0][price_data][product_data][name]": `${name}, invoice ${invoice.invoiceNumber}`,
  }).catch((error: Error) => {
    logger.error(`Checkout failed: ${error.message}`);
    throw appError(502, "PAYMENT_UNAVAILABLE", "Card payment is not available right now. Please try again later.");
  });
  if (!session.url) throw appError(502, "PAYMENT_UNAVAILABLE", "Card payment is not available right now. Please try again later.");
  await prisma.onlineCheckout.create({ data: { organizationId, invoiceId, providerId: session.id, amount: invoice.balance } });
  return { url: session.url };
};

// Records a card payment that Stripe confirmed. Repeated events change nothing.
export const completeCheckout = async (organizationId: string, event: StripeEvent): Promise<void> => {
  const session = event.data.object as { id?: string; payment_status?: string; amount_total?: number };
  if (event.type !== "checkout.session.completed" || session.payment_status !== "paid" || !session.id) return;
  const checkout = await prisma.onlineCheckout.findFirst({ where: { providerId: session.id, organizationId }, include: { organization: { select: { timezone: true, currency: true } }, invoice: { select: { locationId: true, invoiceNumber: true } } } });
  if (!checkout || checkout.completedAt) return;
  const { organization, invoice } = checkout;
  if (session.amount_total !== toMinorUnits(checkout.amount, organization.currency)) throw new Error("Stripe reported a different amount");
  await inTransaction(async (tx) => {
    const claimed = await tx.onlineCheckout.updateMany({ where: { id: checkout.id, completedAt: null }, data: { completedAt: new Date() } });
    if (!claimed.count) return;
    await tx.$queryRaw`SELECT id FROM invoices WHERE id = ${checkout.invoiceId} FOR UPDATE`;
    const current = await tx.invoice.findUniqueOrThrow({ where: { id: checkout.invoiceId }, select: { status: true, balance: true } });
    if (current.status !== "VOID" && new Decimal(current.balance).greaterThanOrEqualTo(checkout.amount)) {
      await recordMovement(tx, systemAuth(organizationId, organization.timezone), checkout.invoiceId, "PAYMENT", { amount: checkout.amount.toFixed(2), method: "ONLINE", reference: session.id?.slice(0, 100), requestKey: checkout.id });
      return;
    }
    // The bill was settled another way in the meantime, so a person must return this money.
    for (const userId of await findRecipients(tx, organizationId, invoice.locationId, "billing.refund", "")) {
      await createNotification(tx, userId, "PAYMENT", `Card payment to return for ${invoice.invoiceNumber}`, "The patient paid online after the bill was already settled. Refund it in Stripe.", `/billing/${checkout.invoiceId}`);
    }
  });
};
