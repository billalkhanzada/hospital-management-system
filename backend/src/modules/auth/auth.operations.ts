import type { AuthContext } from "../../common/auth-context.js";
import { writeAudit } from "../../common/audit.js";
import { createToken, hashPassword, sha256, verifyPassword } from "../../common/crypto.js";
import { appError, invalid, unauthorized } from "../../common/errors.js";
import { env } from "../../config/env.js";
import { inTransaction, prisma } from "../../database/prisma.js";
import { queueMail } from "../../queues/queue.js";
import type { ChangePasswordInput, LoginInput, PreferencesInput, ProfileInput, ResetPasswordInput } from "./auth.schemas.js";
import { useSecondFactor } from "./two-factor.operations.js";
import { createSession } from "./session.operations.js";

const MAX_FAILURES = 5;
const LOCK_MS = 15 * 60_000;
const RESET_MS = 60 * 60_000;
const INVITE_MS = 72 * 60 * 60_000;

// The same text for every failure, so it does not reveal which accounts exist.
const LOGIN_FAILED = "Email or password is incorrect. After 5 failed attempts an account is paused for 15 minutes.";

// Checks credentials, counts failures and opens a session.
export const login = async (input: LoginInput, ip?: string, userAgent?: string): Promise<{ token: string; expiresAt: Date }> => {
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  const matches = await verifyPassword(user?.passwordHash, input.password);
  const isLocked = Boolean(user?.lockedUntil && user.lockedUntil > new Date());
  if (!user) throw unauthorized(LOGIN_FAILED);
  if (!matches && !isLocked) await recordFailedLogin(user.id, user.organizationId);
  if (!matches || isLocked || user.status !== "ACTIVE") throw unauthorized(LOGIN_FAILED);
  if (user.totpEnabledAt) {
    if (!input.code) throw appError(401, "TWO_FACTOR_REQUIRED", "Enter the code from your authenticator app.");
    if (!(await useSecondFactor(user, input.code))) {
      await recordFailedLogin(user.id, user.organizationId);
      throw appError(401, "TWO_FACTOR_REQUIRED", "The code is not correct. Wait for the next one and try again.");
    }
  }
  await prisma.user.update({ where: { id: user.id }, data: { failedLoginCount: 0, lockedUntil: null, lastLoginAt: new Date() } });
  await writeAudit(prisma, { organizationId: user.organizationId, userId: user.id }, "auth.login", "User", user.id);
  return createSession(user.id, ip, userAgent);
};

// Adds one failure and pauses the account at the limit.
const recordFailedLogin = async (userId: string, organizationId: string): Promise<void> => {
  const { failedLoginCount } = await prisma.user.update({
    where: { id: userId }, data: { failedLoginCount: { increment: 1 } }, select: { failedLoginCount: true },
  });
  if (failedLoginCount < MAX_FAILURES) return;
  await prisma.user.update({ where: { id: userId }, data: { failedLoginCount: 0, lockedUntil: new Date(Date.now() + LOCK_MS) } });
  await writeAudit(prisma, { organizationId, userId }, "auth.locked", "User", userId);
};

// Ends the current session.
export const logout = async (auth: AuthContext): Promise<void> => {
  await prisma.session.deleteMany({ where: { id: auth.sessionId } });
  await writeAudit(prisma, auth, "auth.logout", "User", auth.userId);
};

// Returns the profile, permissions and clinic details the frontend needs.
export const getCurrentUser = async (auth: AuthContext) => {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: auth.userId },
    select: {
      id: true, email: true, firstName: true, lastName: true, phone: true, preferences: true,
      roles: { select: { role: { select: { name: true } } } },
      totpEnabledAt: true, isPlatformAdmin: true,
      organization: { select: { labels: true, staffNeedTwoStep: true, slug: true, status: true, trialEndsAt: true, phone: true, email: true, address: true, taxNumber: true, salesTaxNumber: true, logoStoredName: true, phoneCode: true, name: true, timezone: true, currency: true, brandColor: true, specialties: true, taxRate: true } },
    },
  });
  const locations = await prisma.location.findMany({
    where: { organizationId: auth.organizationId, isActive: true, id: auth.locationIds ? { in: auth.locationIds } : undefined },
    select: { id: true, name: true, code: true, timezone: true }, orderBy: { name: "asc" },
  });
  const { totpEnabledAt, organization: { logoStoredName, ...organization }, ...account } = user;
  return {
    ...account, organization: { ...organization, hasLogo: Boolean(logoStoredName), isReadOnly: auth.isReadOnly }, isTwoFactorOn: Boolean(totpEnabledAt), needsTwoStep: auth.needsTwoStep, roles: user.roles.map(({ role }) => role.name), locations, doctorId: auth.doctorId, modulesOff: auth.modulesOff,
    permissions: [...auth.permissions].sort(), hasAllLocations: auth.locationIds === null,
  };
};

// Updates the signed-in user's own contact details.
export const updateProfile = async (auth: AuthContext, input: ProfileInput): Promise<void> => {
  await prisma.user.update({ where: { id: auth.userId }, data: input });
  await writeAudit(prisma, auth, "auth.profile_updated", "User", auth.userId);
};

// Keeps the display and sound choices with the account, so they are the same on every device.
export const savePreferences = async (auth: AuthContext, preferences: PreferencesInput): Promise<void> => {
  await prisma.user.update({ where: { id: auth.userId }, data: { preferences } });
};

// Changes the password and signs out every other device.
export const changePassword = async (auth: AuthContext, input: ChangePasswordInput): Promise<void> => {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: auth.userId }, select: { passwordHash: true } });
  if (!(await verifyPassword(user.passwordHash, input.currentPassword))) {
    throw invalid("Please check the highlighted fields.", { currentPassword: "Current password is incorrect" });
  }
  const passwordHash = await hashPassword(input.newPassword);
  await inTransaction(async (tx) => {
    await tx.user.update({ where: { id: auth.userId }, data: { passwordHash } });
    await tx.session.deleteMany({ where: { userId: auth.userId, id: { not: auth.sessionId } } });
    await writeAudit(tx, auth, "auth.password_changed", "User", auth.userId);
  });
};

// Creates a single-use link and cancels older ones.
const createResetLink = async (userId: string, lifetime: number): Promise<string> => {
  const token = createToken();
  await inTransaction(async (tx) => {
    await tx.passwordResetToken.deleteMany({ where: { userId } });
    await tx.passwordResetToken.create({ data: { userId, tokenHash: sha256(token), expiresAt: new Date(Date.now() + lifetime) } });
  });
  // The fragment keeps the token out of server logs and referrer headers.
  return `${env.WEB_ORIGIN}/reset-password#token=${token}`;
};

// Emails a reset link when the account exists and is active.
export const requestPasswordReset = async (email: string): Promise<void> => {
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true, firstName: true, status: true } });
  if (!user || user.status !== "ACTIVE") return;
  const link = await createResetLink(user.id, RESET_MS);
  const text = `Hello ${user.firstName},\n\nChoose a new password here (valid for 1 hour):\n${link}\n\nIf you did not ask for this, ignore this email.`;
  await queueMail({ to: email, subject: "Reset your password", text });
};

// Emails a new team member a link to choose their first password.
export const sendInvitation = async (user: { id: string; email: string; firstName: string }, clinicName: string): Promise<void> => {
  const link = await createResetLink(user.id, INVITE_MS);
  const text = `Hello ${user.firstName},\n\n${clinicName} created an account for you. Choose your password here (valid for 3 days):\n${link}`;
  await queueMail({ to: user.email, subject: `Your ${clinicName} account`, text });
};

// Uses a reset link once, saves the password and ends all sessions.
export const resetPassword = async (input: ResetPasswordInput): Promise<void> => {
  const passwordHash = await hashPassword(input.password);
  const tokenHash = sha256(input.token);
  await inTransaction(async (tx) => {
    const now = new Date();
    const used = await tx.passwordResetToken.updateMany({ where: { tokenHash, usedAt: null, expiresAt: { gt: now } }, data: { usedAt: now } });
    if (!used.count) throw appError(400, "RESET_LINK_INVALID", "This link has expired or was already used. Please request a new one.");
    const { user } = await tx.passwordResetToken.findUniqueOrThrow({ where: { tokenHash }, select: { user: { select: { id: true, organizationId: true } } } });
    await tx.user.update({ where: { id: user.id }, data: { passwordHash, failedLoginCount: 0, lockedUntil: null } });
    await tx.session.deleteMany({ where: { userId: user.id } });
    await writeAudit(tx, { organizationId: user.organizationId, userId: user.id }, "auth.password_reset", "User", user.id);
  });
};
