import { Logger } from "@nestjs/common";
import type { AuthContext } from "../../common/auth-context.js";
import { writeAudit } from "../../common/audit.js";
import { createPassword, hashPassword } from "../../common/crypto.js";
import { checkEmail } from "../../common/email-check.js";
import { conflict, invalid, notFound, type FieldErrors } from "../../common/errors.js";
import { removeStored } from "../../common/files.js";
import { DAY, dateOnly } from "../../common/time.js";
import { inTransaction, prisma } from "../../database/prisma.js";
import { loginLink, type MailBrand } from "../../queues/mail-page.js";
import { isMailOn, sendMail, senderAddress } from "../../queues/mail.js";
import { replaceLogo, storeLogo } from "../settings/settings.operations.js";
import type { ClinicDetails, NewClinic } from "./clinics.schemas.js";
import { createOrganization } from "./create-organization.js";

const FIRST_PASSWORD_DAYS = 7;
const logger = new Logger("Clinics");
type Upload = { buffer: Buffer } | undefined;

// Turns a clinic name into a free web address, such as "city-care" or "city-care-2".
export const findFreeSlug = async (name: string): Promise<string> => {
  const letters = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50).replace(/-$/, "");
  const base = letters.length < 3 ? "clinic" : letters;
  for (let number = 1; ; number += 1) {
    const slug = number === 1 ? base : `${base}-${number}`;
    if (!(await prisma.organization.count({ where: { slug } }))) return slug;
  }
};

// Refuses addresses that cannot receive email. An address that nobody can confirm is accepted.
const assertMailboxes = async (emails: Record<string, string>): Promise<void> => {
  const results = await Promise.all(Object.entries(emails).map(async ([field, email]) => [field, await checkEmail(email)] as const));
  const problems: FieldErrors = Object.fromEntries(results.filter(([, check]) => check.result === "MISSING").map(([field, check]) => [field, check.message]));
  if (Object.keys(problems).length) throw invalid("Please check the highlighted fields.", problems);
};

const assertPlan = async (planKey?: string | null): Promise<void> => {
  if (planKey && !(await prisma.plan.count({ where: { key: planKey } }))) throw invalid("Choose a listed plan.", { planKey: "Choose a listed plan" });
};

const newFirstPassword = async () => {
  const password = createPassword();
  return { password, account: { passwordHash: await hashPassword(password), mustChangePassword: true, firstPasswordUntil: new Date(Date.now() + FIRST_PASSWORD_DAYS * DAY) } };
};

// Sends the sign-in details at once. The password is never stored, logged, queued or shown to the owner.
const sendWelcome = async (user: { email: string; firstName: string }, clinic: MailBrand, password: string): Promise<boolean> => {
  try {
    await sendMail({
      to: user.email, subject: `Your ${clinic.name} account is ready`, senderName: "Caremint",
      lines: [`Hello ${user.firstName},`, `The account for ${clinic.name} is ready. You are its admin, so you can add branches, staff and doctors.`],
      details: [["Website", loginLink()], ["Email", user.email], ["First password", password]], button: { label: "Sign in", link: loginLink() },
      steps: ["Sign in with the first password.", "Choose your own password. The first one then stops working.", "Add your branches and invite your staff."],
      note: `The first password works for ${FIRST_PASSWORD_DAYS} days. Please do not forward this email.`, brand: clinic,
    });
    return true;
  } catch (error) {
    // Only the kind of problem is logged. The full error could repeat the address.
    logger.error(`Welcome email failed: ${(error as NodeJS.ErrnoException).code ?? "unknown"}`);
    return false;
  }
};

// Opens a clinic with its admin account and emails a random first password.
export const createClinic = async (auth: AuthContext, input: NewClinic, logo: Upload) => {
  const { adminFirstName, adminLastName, adminEmail, adminPhone, status, planKey, trialEndsOn, ...details } = input;
  if (await prisma.user.count({ where: { email: adminEmail } })) throw invalid("Please check the highlighted fields.", { adminEmail: "This email already has an account" });
  await assertPlan(planKey);
  await assertMailboxes({ email: details.email, adminEmail });
  const logoStoredName = logo ? await storeLogo(logo) : null;
  const { password, account } = await newFirstPassword();
  try {
    const { organization, user } = await createOrganization(
      { ...details, slug: await findFreeSlug(details.name), status, planKey, trialEndsAt: status === "TRIAL" ? dateOnly(trialEndsOn) : null, logoStoredName },
      { email: adminEmail, firstName: adminFirstName, lastName: adminLastName, phone: adminPhone, ...account },
    );
    await writeAudit(prisma, auth, "platform.clinic_created", "Organization", organization.id);
    return { id: organization.id, isEmailSent: user ? await sendWelcome(user, organization, password) : false };
  } catch (error) {
    if (logoStoredName) await removeStored(logoStoredName);
    throw error;
  }
};

// The admin is the first person of the clinic who has every right.
const findAdmin = (organizationId: string) =>
  prisma.user.findFirst({
    where: { organizationId, roles: { some: { role: { name: "Super Admin", isSystem: true } } } }, orderBy: { createdAt: "asc" },
    select: { id: true, firstName: true, lastName: true, email: true, phone: true, lastLoginAt: true, mustChangePassword: true, firstPasswordUntil: true },
  });

const findClinic = async (id: string) => {
  const clinic = await prisma.organization.findFirst({
    where: { id, isPlatform: false },
    select: {
      id: true, slug: true, name: true, licenseNumber: true, taxNumber: true, phone: true, whatsapp: true, email: true, website: true, address: true, city: true, brandColor: true, timezone: true, currency: true, phoneCode: true,
      status: true, planKey: true, trialEndsAt: true, createdAt: true, logoStoredName: true, _count: { select: { users: true, locations: true, patients: true } },
    },
  });
  if (!clinic) throw notFound("Clinic");
  return clinic;
};

// Shows one clinic with its branches and admin. It never includes patient records.
export const getClinic = async (id: string) => {
  const { logoStoredName, ...clinic } = await findClinic(id);
  const [admin, branches] = await Promise.all([findAdmin(id), prisma.location.findMany({ where: { organizationId: id }, select: { id: true, name: true, city: true, address: true, phone: true, isActive: true }, orderBy: { name: "asc" } })]);
  return { ...clinic, hasLogo: Boolean(logoStoredName), admin, branches };
};

export const updateDetails = async (auth: AuthContext, id: string, input: ClinicDetails, logo: Upload): Promise<void> => {
  const current = await findClinic(id);
  if (input.email !== current.email) await assertMailboxes({ email: input.email });
  if (logo) await replaceLogo(id, await storeLogo(logo));
  await prisma.organization.update({ where: { id }, data: input });
  await writeAudit(prisma, auth, "platform.clinic_details_updated", "Organization", id);
};

// Sends a new first password, also to a corrected address. It stops once the admin has their own password.
export const resendWelcome = async (auth: AuthContext, id: string, email: string): Promise<{ isEmailSent: boolean }> => {
  const [clinic, admin] = await Promise.all([findClinic(id), findAdmin(id)]);
  if (!admin) throw notFound("Admin account");
  if (!admin.mustChangePassword) throw conflict("This admin already chose their own password. They can use \"Forgot password?\" on the sign-in page.");
  if (email !== admin.email && (await prisma.user.count({ where: { email } }))) throw invalid("Please check the highlighted fields.", { email: "This email already has an account" });
  await assertMailboxes({ email });
  const { password, account } = await newFirstPassword();
  await inTransaction(async (tx) => {
    await tx.user.update({ where: { id: admin.id }, data: { ...account, email, failedLoginCount: 0, lockedUntil: null } });
    await tx.session.deleteMany({ where: { userId: admin.id } });
    await writeAudit(tx, auth, "platform.first_password_sent", "User", admin.id);
  });
  return { isEmailSent: await sendWelcome({ email, firstName: admin.firstName }, clinic, password) };
};

export const getMailState = () => ({ isOn: isMailOn, from: senderAddress });

// Sends a sample to the owner, to prove that the mail server settings work.
export const sendTestMail = async (auth: AuthContext): Promise<void> => {
  const { email, firstName } = await prisma.user.findUniqueOrThrow({ where: { id: auth.userId }, select: { email: true, firstName: true } });
  try {
    await sendMail({ to: email, subject: "Caremint can send email", lines: [`Hello ${firstName},`, "Your mail server works. New clinics will receive their sign-in details from this address."] });
  } catch (error) {
    const { code, responseCode } = error as { code?: string; responseCode?: number };
    logger.error(`Test email failed: ${code ?? "unknown"} ${responseCode ?? ""}`);
    throw conflict(code === "EAUTH" ? "The mail server refused the user name or password. For Google, use an app password." : "The mail server could not be reached. Check SMTP_URL in backend/.env and restart the API.");
  }
};
