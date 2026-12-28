import type { AuthContext } from "../../common/auth-context.js";
import { writeAudit } from "../../common/audit.js";
import { appError, conflict, notFound } from "../../common/errors.js";
import { env } from "../../config/env.js";
import { prisma } from "../../database/prisma.js";
import { stripeRequest, type StripeEvent } from "../payments-online/stripe.js";
import { isClosed } from "../auth/session.operations.js";

export const listPlans = () => prisma.plan.findMany({ where: { isActive: true }, omit: { stripePriceId: true }, orderBy: { monthlyPrice: "asc" } });

export const getSubscription = async (auth: AuthContext) => {
  const [organization, plans, staff, locations] = await Promise.all([
    prisma.organization.findUniqueOrThrow({ where: { id: auth.organizationId }, select: { status: true, planKey: true, trialEndsAt: true, stripeCustomerId: true } }), listPlans(),
    prisma.user.count({ where: { organizationId: auth.organizationId, status: "ACTIVE" } }), prisma.location.count({ where: { organizationId: auth.organizationId, isActive: true } }),
  ]);
  const { stripeCustomerId, ...rest } = organization;
  return { ...rest, isReadOnly: isClosed(organization), plans, usage: { staff, locations }, canPayOnline: Boolean(env.PLATFORM_STRIPE_SECRET_KEY), hasBilling: Boolean(stripeCustomerId) };
};

const callStripe = async (path: string, fields: Record<string, string>): Promise<{ url: string }> => {
  const { url } = await stripeRequest(env.PLATFORM_STRIPE_SECRET_KEY, "POST", path, fields).catch(() => ({ url: null }));
  if (!url) throw appError(502, "PAYMENT_UNAVAILABLE", "The payment page is not available right now. Please try again later.");
  return { url };
};

// Opens the page where a clinic starts its monthly subscription.
export const startSubscription = async (auth: AuthContext, planKey: string): Promise<{ url: string }> => {
  const [plan, organization, user] = await Promise.all([
    prisma.plan.findFirst({ where: { key: planKey, isActive: true } }), prisma.organization.findUniqueOrThrow({ where: { id: auth.organizationId } }), prisma.user.findUniqueOrThrow({ where: { id: auth.userId }, select: { email: true } }),
  ]);
  if (!plan) throw notFound("Plan");
  if (!env.PLATFORM_STRIPE_SECRET_KEY || !plan.stripePriceId) throw conflict("Online payment for plans is not connected yet. Please contact us to start this plan.");
  if (organization.stripeSubscriptionId && organization.status === "ACTIVE") throw conflict("Change your plan on the billing page instead.");
  const customer: Record<string, string> = organization.stripeCustomerId ? { customer: organization.stripeCustomerId } : { customer_email: user.email };
  await writeAudit(prisma, auth, "subscription.started", "Organization", auth.organizationId, { planKey });
  return callStripe("/v1/checkout/sessions", {
    ...customer, mode: "subscription", client_reference_id: auth.organizationId, "line_items[0][price]": plan.stripePriceId, "line_items[0][quantity]": "1",
    "metadata[planKey]": plan.key, "subscription_data[metadata][planKey]": plan.key, success_url: `${env.WEB_ORIGIN}/subscription?paid=1`, cancel_url: `${env.WEB_ORIGIN}/subscription`,
  });
};

// Opens the page where a clinic changes its card or cancels.
export const openBillingPage = async (auth: AuthContext): Promise<{ url: string }> => {
  const { stripeCustomerId } = await prisma.organization.findUniqueOrThrow({ where: { id: auth.organizationId }, select: { stripeCustomerId: true } });
  if (!stripeCustomerId || !env.PLATFORM_STRIPE_SECRET_KEY) throw conflict("This clinic has no online subscription.");
  return callStripe("/v1/billing_portal/sessions", { customer: stripeCustomerId, return_url: `${env.WEB_ORIGIN}/subscription` });
};

// Keeps the clinic status in step with its paid subscription.
export const applySubscriptionEvent = async (event: StripeEvent): Promise<void> => {
  const object = event.data.object as { id: string; client_reference_id?: string; customer?: string; subscription?: string; status?: string; mode?: string; metadata?: { planKey?: string }; items?: { data?: { price?: { id?: string } }[] } };
  if (event.type === "checkout.session.completed" && object.mode === "subscription" && object.client_reference_id) {
    await prisma.organization.updateMany({ where: { id: object.client_reference_id }, data: { status: "ACTIVE", trialEndsAt: null, planKey: object.metadata?.planKey, stripeCustomerId: object.customer, stripeSubscriptionId: object.subscription } });
  }
  if (event.type === "customer.subscription.updated" || event.type === "customer.subscription.deleted") {
    const isPaid = event.type.endsWith("updated") && ["active", "trialing", "past_due"].includes(object.status ?? "");
    const priceId = object.items?.data?.[0]?.price?.id;
    const plan = priceId ? await prisma.plan.findFirst({ where: { stripePriceId: priceId }, select: { key: true } }) : null;
    await prisma.organization.updateMany({ where: { stripeSubscriptionId: object.id }, data: { status: isPaid ? "ACTIVE" : "SUSPENDED", planKey: plan?.key } });
  }
};

// Stops a clinic from adding more than its plan includes.
export const assertPlanAllows = async (organizationId: string, what: "staff" | "locations"): Promise<void> => {
  const { planKey } = await prisma.organization.findUniqueOrThrow({ where: { id: organizationId }, select: { planKey: true } });
  const plan = planKey ? await prisma.plan.findUnique({ where: { key: planKey } }) : null;
  if (!plan) return;
  const used = what === "staff" ? await prisma.user.count({ where: { organizationId, status: "ACTIVE" } }) : await prisma.location.count({ where: { organizationId, isActive: true } });
  const limit = what === "staff" ? plan.maxStaff : plan.maxLocations;
  if (used >= limit) throw conflict(`Your ${plan.name} plan includes ${limit} ${what === "staff" ? "active staff accounts" : "active locations"}. Choose a larger plan to add more.`);
};
