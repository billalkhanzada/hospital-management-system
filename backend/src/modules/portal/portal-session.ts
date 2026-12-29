import { createParamDecorator, type CanActivate, type ExecutionContext } from "@nestjs/common";
import type { Request, Response } from "express";
import { readModulesOff } from "../../common/modules.js";
import { createToken, sha256 } from "../../common/crypto.js";
import { unauthorized } from "../../common/errors.js";
import { env } from "../../config/env.js";
import { prisma } from "../../database/prisma.js";

export const PORTAL_COOKIE = "patient_session";
const LIFETIME = 12 * 3_600_000;
const cookieOptions = { httpOnly: true, secure: env.isProduction, sameSite: "lax", path: "/api/portal" } as const;

export type PortalContext = { accountId: string; sessionId: string; organizationId: string; timezone: string; patientIds: string[] };
type PortalRequest = Request & { portal?: PortalContext };

// Finds every patient registered with this phone or email.
export const findPatientsByContact = async (organizationId: string, contact: string): Promise<string[]> => {
  const digits = contact.includes("@") ? null : contact.replace(/\D/g, "").slice(-10);
  if (digits !== null && digits.length < 9) return [];
  const rows = digits === null
    ? await prisma.patient.findMany({ where: { organizationId, archivedAt: null, email: contact }, select: { id: true } })
    : await prisma.$queryRaw<{ id: string }[]>`SELECT id FROM patients WHERE organizationId = ${organizationId} AND archivedAt IS NULL AND RIGHT(REGEXP_REPLACE(phone, '[^0-9]', ''), ${digits.length}) = ${digits}`;
  return rows.map((row) => row.id);
};

export const openPortalSession = async (response: Response, accountId: string): Promise<void> => {
  const token = createToken();
  const expires = new Date(Date.now() + LIFETIME);
  await prisma.patientSession.create({ data: { accountId, tokenHash: sha256(token), expiresAt: expires } });
  response.cookie(PORTAL_COOKIE, token, { ...cookieOptions, expires });
};

export const closePortalSession = async (response: Response, sessionId: string): Promise<void> => {
  await prisma.patientSession.deleteMany({ where: { id: sessionId } });
  response.clearCookie(PORTAL_COOKIE, cookieOptions);
};

// Loads the signed-in family. Contacts are checked again on every request, so a changed phone number ends access at once.
export const portalGuard: CanActivate = {
  canActivate: async (context: ExecutionContext): Promise<boolean> => {
    const request = context.switchToHttp().getRequest<PortalRequest>();
    const token: unknown = request.cookies?.[PORTAL_COOKIE];
    const session = typeof token === "string" ? await prisma.patientSession.findUnique({ where: { tokenHash: sha256(token) }, include: { account: { include: { members: { where: { patient: { archivedAt: null } }, select: { patientId: true } }, organization: { select: { timezone: true, status: true, modulesOff: true } } } } } }) : null;
    if (!session || session.expiresAt <= new Date() || session.account.organization.status === "SUSPENDED" || readModulesOff(session.account.organization.modulesOff).includes("portal")) throw unauthorized();
    const { account } = session;
    const own = await findPatientsByContact(account.organizationId, account.contact);
    // Linked relatives stay visible only while the main contact is still registered.
    if (!own.length) throw unauthorized();
    request.portal = { accountId: account.id, sessionId: session.id, organizationId: account.organizationId, timezone: account.organization.timezone, patientIds: [...new Set([...own, ...account.members.map((member) => member.patientId)])] };
    return true;
  },
};

export const Portal = createParamDecorator((_: unknown, context: ExecutionContext) => context.switchToHttp().getRequest<PortalRequest>().portal);
