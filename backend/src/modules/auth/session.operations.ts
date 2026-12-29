import type { Response } from "express";
import type { AuthContext } from "../../common/auth-context.js";
import { createToken, sha256 } from "../../common/crypto.js";
import { readModulesOff } from "../../common/modules.js";
import { env } from "../../config/env.js";
import { prisma } from "../../database/prisma.js";

export const SESSION_COOKIE = "clinic_session";
const IDLE_MS = env.SESSION_IDLE_MINUTES * 60_000;
const MAX_MS = env.SESSION_MAX_HOURS * 3_600_000;

const cookieOptions = { httpOnly: true, secure: env.isProduction, sameSite: "lax", path: "/api" } as const;

export const setSessionCookie = (response: Response, token: string, expires: Date): void => {
  response.cookie(SESSION_COOKIE, token, { ...cookieOptions, expires });
};

export const clearSessionCookie = (response: Response): void => {
  response.clearCookie(SESSION_COOKIE, cookieOptions);
};

// Creates a session and returns the raw token, which is never stored.
export const createSession = async (userId: string, ip?: string, userAgent?: string): Promise<{ token: string; expiresAt: Date }> => {
  const token = createToken();
  const expiresAt = new Date(Date.now() + Math.min(IDLE_MS, MAX_MS));
  await prisma.session.create({
    data: { userId, tokenHash: sha256(token), expiresAt, ip: ip?.slice(0, 64), userAgent: userAgent?.slice(0, 255) },
  });
  return { token, expiresAt };
};

// A clinic becomes read-only when it is suspended or its trial is over.
export const isClosed = (organization: { status: string; trialEndsAt: Date | null }): boolean =>
  organization.status === "SUSPENDED" || (organization.status === "TRIAL" && organization.trialEndsAt !== null && organization.trialEndsAt <= new Date());

type ResolvedSession = { auth: AuthContext; renewedUntil: Date | null };

// Finds a live session, loads current permissions and extends the idle time.
export const resolveSession = async (token: string): Promise<ResolvedSession | null> => {
  const session = await prisma.session.findUnique({
    where: { tokenHash: sha256(token) },
    include: {
      user: {
        select: {
          id: true, firstName: true, lastName: true, organizationId: true, status: true,
          isPlatformAdmin: true, totpEnabledAt: true, organization: { select: { staffNeedTwoStep: true, timezone: true, status: true, trialEndsAt: true, modulesOff: true } }, doctor: { select: { id: true } },
          locations: { select: { locationId: true } },
          roles: { select: { roleId: true, role: { select: { permissions: { select: { permissionKey: true } } } } } },
        },
      },
    },
  });
  const now = Date.now();
  if (!session || session.expiresAt.getTime() <= now || session.user.status !== "ACTIVE") return null;

  const { user } = session;
  const permissions = new Set(user.roles.flatMap(({ role }) => role.permissions.map((item) => item.permissionKey)));
  const auth: AuthContext = {
    userId: user.id, userName: `${user.firstName} ${user.lastName}`, sessionId: session.id,
    organizationId: user.organizationId, timezone: user.organization.timezone, permissions,
    locationIds: permissions.has("locations.all") ? null : user.locations.map((item) => item.locationId),
    doctorId: user.doctor?.id ?? null, roleIds: user.roles.map((item) => item.roleId), modulesOff: readModulesOff(user.organization.modulesOff), isPlatformAdmin: user.isPlatformAdmin, needsTwoStep: user.organization.staffNeedTwoStep && !user.totpEnabledAt, isReadOnly: isClosed(user.organization),
  };
  // Written at most once a minute to avoid an update on every request.
  if (now - session.lastSeenAt.getTime() < 60_000) return { auth, renewedUntil: null };
  const renewedUntil = new Date(Math.min(now + IDLE_MS, session.createdAt.getTime() + MAX_MS));
  await prisma.session.updateMany({ where: { id: session.id }, data: { lastSeenAt: new Date(now), expiresAt: renewedUntil } });
  return { auth, renewedUntil };
};
