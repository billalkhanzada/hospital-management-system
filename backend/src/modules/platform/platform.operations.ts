import * as Yup from "yup";
import type { AuthContext } from "../../common/auth-context.js";
import { writeAudit } from "../../common/audit.js";
import { conflict, invalid, notFound } from "../../common/errors.js";
import { pageFields, toPage, toSkipTake } from "../../common/pagination.js";
import { DAY, dateOnly, isTimezone } from "../../common/time.js";
import { env } from "../../config/env.js";
import { prisma } from "../../database/prisma.js";
import { OrganizationStatus } from "../../generated/prisma/enums.js";
import { queueMail } from "../../queues/queue.js";
import { choice, money, optionalDate, optionalText, requiredEmail, requiredNumber, requiredText } from "../../validators/fields.js";
import { sendInvitation } from "../auth/auth.operations.js";
import { createOrganization } from "./create-organization.js";

const TRIAL_DAYS = 14;
const currencies = Intl.supportedValuesOf("currency");

export const signupSchema = Yup.object({
  clinicName: requiredText("Clinic name", 120), firstName: requiredText("First name", 80), lastName: requiredText("Last name", 80), email: requiredEmail,
  timezone: Yup.string().required("Timezone is required").test("timezone", "Choose a valid timezone", (value) => isTimezone(value ?? "")), currency: Yup.string().uppercase().oneOf(currencies, "Choose a valid currency").required("Currency is required"),
});
export const clinicQuerySchema = Yup.object({ ...pageFields, search: optionalText("Search", 80), status: choice(OrganizationStatus, "Status") });
export const clinicSchema = Yup.object({ status: choice(OrganizationStatus, "Status").required("Status is required"), planKey: optionalText("Plan", 40), trialEndsOn: optionalDate("Trial end").when("status", { is: "TRIAL", then: (schema) => schema.required("Trial end is required") }) });
export const planSchema = Yup.object({
  key: Yup.string().trim().lowercase().matches(/^[a-z0-9-]{2,40}$/, "Use letters, numbers or dashes").required("Key is required"), name: requiredText("Name", 80), monthlyPrice: money("Price"), currency: Yup.string().uppercase().oneOf(currencies, "Choose a valid currency").required("Currency is required"),
  maxStaff: requiredNumber("Staff accounts", 1, 10_000).integer(), maxLocations: requiredNumber("Locations", 1, 1000).integer(), stripePriceId: optionalText("Stripe price", 80), isActive: Yup.boolean().default(true),
});

const toSlug = (name: string): string => `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "clinic"}-${Date.now().toString(36)}`;

// Opens a clinic with a free trial. The answer is the same when the email already has an account.
export const signUp = async (input: Yup.InferType<typeof signupSchema>): Promise<void> => {
  if (!env.SIGNUP_ON) throw conflict("New clinics cannot sign up online right now. Please contact us.");
  const known = await prisma.user.findUnique({ where: { email: input.email }, select: { firstName: true } });
  if (known) return queueMail({ to: input.email, subject: "You already have an account", text: `Hello ${known.firstName},\n\nSomeone tried to open a new clinic with this email, but it already has an account. Sign in here: ${env.WEB_ORIGIN}/login` });
  const { organization, roles } = await createOrganization({ name: input.clinicName, slug: toSlug(input.clinicName), timezone: input.timezone, currency: input.currency, status: "TRIAL", trialEndsAt: new Date(Date.now() + TRIAL_DAYS * DAY) });
  const user = await prisma.user.create({ data: { organizationId: organization.id, email: input.email, firstName: input.firstName, lastName: input.lastName, roles: { create: { roleId: roles["Super Admin"] as string } } } });
  await writeAudit(prisma, { organizationId: organization.id, userId: user.id }, "organization.signed_up", "Organization", organization.id);
  await sendInvitation(user, organization.name);
};

// Lists clinics with counts only. Platform staff never see patient records here.
export const listClinics = async (query: Yup.InferType<typeof clinicQuerySchema>) => {
  const where = { status: query.status, name: query.search ? { contains: query.search } : undefined };
  const [items, total] = await Promise.all([
    prisma.organization.findMany({ where, select: { id: true, name: true, slug: true, status: true, planKey: true, trialEndsAt: true, createdAt: true, _count: { select: { users: true, locations: true, patients: true } } }, orderBy: { createdAt: "desc" }, ...toSkipTake(query) }),
    prisma.organization.count({ where }),
  ]);
  return toPage(items, total, query);
};

export const updateClinic = async (auth: AuthContext, id: string, input: Yup.InferType<typeof clinicSchema>): Promise<void> => {
  if (id === auth.organizationId && input.status === "SUSPENDED") throw conflict("You cannot suspend your own clinic.");
  if (input.planKey && !(await prisma.plan.count({ where: { key: input.planKey } }))) throw invalid("Choose a listed plan.", { planKey: "Choose a listed plan" });
  const changed = await prisma.organization.updateMany({ where: { id }, data: { status: input.status, planKey: input.planKey ?? null, trialEndsAt: input.status === "TRIAL" ? dateOnly(input.trialEndsOn) : null } });
  if (!changed.count) throw notFound("Clinic");
  await writeAudit(prisma, auth, "platform.clinic_updated", "Organization", id, { status: input.status, planKey: input.planKey ?? null });
};

export const listAllPlans = () => prisma.plan.findMany({ orderBy: { monthlyPrice: "asc" } });

export const savePlan = async (auth: AuthContext, input: Yup.InferType<typeof planSchema>): Promise<void> => {
  const { key, ...data } = input;
  await prisma.plan.upsert({ where: { key }, create: input, update: data });
  await writeAudit(prisma, auth, "platform.plan_saved", "Plan", null, { key });
};
