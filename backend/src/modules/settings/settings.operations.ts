import { randomUUID } from "node:crypto";
import type { AuthContext } from "../../common/auth-context.js";
import { writeAudit } from "../../common/audit.js";
import { invalid, notFound } from "../../common/errors.js";
import { toPage, toSkipTake } from "../../common/pagination.js";
import { inTransaction, prisma } from "../../database/prisma.js";
import { removeStored, writeStored } from "../../common/files.js";
import { encrypt } from "../../common/secrets.js";
import type { ModuleKey } from "../../common/modules.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { detectType } from "../patients/documents.operations.js";
import type { AUDIT_GROUPS, AuditQuery, IntegrationInput, SettingsInput } from "./settings.schemas.js";

export const getSettings = (auth: AuthContext) =>
  prisma.organization.findUniqueOrThrow({ where: { id: auth.organizationId }, omit: { id: true, isPlatform: true, createdAt: true, updatedAt: true, logoStoredName: true } });

export const updateSettings = (auth: AuthContext, input: SettingsInput): Promise<void> =>
  inTransaction(async (tx) => {
    if (await tx.organization.count({ where: { slug: input.slug, id: { not: auth.organizationId } } })) throw invalid("Please check the highlighted fields.", { slug: "Another clinic uses this address" });
    await tx.organization.update({ where: { id: auth.organizationId }, data: { ...input, labels: input.labels as Prisma.InputJsonObject } });
    await writeAudit(tx, auth, "settings.updated", "Organization", auth.organizationId);
  });

// Checks that a file is a picture and stores it under a random name.
export const storeLogo = async (file: { buffer: Buffer } | undefined): Promise<string> => {
  const type = file && detectType(file.buffer);
  if (!type || type.extension === "pdf") throw invalid("Choose a PNG or JPG picture up to 1 MB.", { file: "Choose a PNG or JPG picture up to 1 MB" });
  const name = `${randomUUID()}.${type.extension}`;
  await writeStored(name, file.buffer);
  return name;
};

// Points the clinic to its new logo and removes the old file.
export const replaceLogo = async (organizationId: string, logoStoredName: string): Promise<void> => {
  const previous = await prisma.organization.findUniqueOrThrow({ where: { id: organizationId }, select: { logoStoredName: true } });
  await prisma.organization.update({ where: { id: organizationId }, data: { logoStoredName } });
  if (previous.logoStoredName) await removeStored(previous.logoStoredName);
};

// Saves the logo that a clinic chose in its settings.
export const saveLogo = async (auth: AuthContext, file: { buffer: Buffer } | undefined): Promise<void> => {
  const logoStoredName = await storeLogo(file);
  await replaceLogo(auth.organizationId, logoStoredName);
  await writeAudit(prisma, auth, "settings.logo_changed", "Organization", auth.organizationId);
};

// Lists other systems with the state of their queue. The key itself is never sent back.
export const listIntegrations = async (auth: AuthContext) => {
  const [rows, counts] = await Promise.all([
    prisma.integration.findMany({ where: { organizationId: auth.organizationId }, omit: { organizationId: true }, orderBy: { createdAt: "asc" } }),
    prisma.syncItem.groupBy({ by: ["integrationId", "status"], where: { organizationId: auth.organizationId }, _count: { _all: true } }),
  ]);
  const count = (id: string, status: string): number => counts.find((row) => row.integrationId === id && row.status === status)?._count._all ?? 0;
  return rows.map(({ secret, ...row }) => ({ ...row, hasSecret: Boolean(secret), waiting: count(row.id, "WAITING"), sent: count(row.id, "SENT"), failed: count(row.id, "FAILED") }));
};

// Saves a connection. While it is on, changed records are sent in the background.
export const saveIntegration = async (auth: AuthContext, input: IntegrationInput) => {
  const { provider, secret, sendExisting, ...given } = input;
  const known = await prisma.integration.findUnique({ where: { organizationId_provider: { organizationId: auth.organizationId, provider } }, select: { isActive: true, baseUrl: true } });
  const isStarting = given.isActive && (!known?.isActive || sendExisting);
  const details = { ...given, ...(secret && { secret: encrypt(secret) }), ...(isStarting && { scannedAt: sendExisting ? null : new Date() }) };
  // A saved key must not follow a changed address.
  if (known?.baseUrl && known.baseUrl !== given.baseUrl && !secret) Object.assign(details, { secret: null });
  const integration = await prisma.integration.upsert({
    where: { organizationId_provider: { organizationId: auth.organizationId, provider } },
    create: { ...details, provider, organizationId: auth.organizationId }, update: details, select: { id: true },
  });
  await writeAudit(prisma, auth, "integration.saved", "Integration", integration.id, { provider, isActive: given.isActive });
  return integration;
};

export const deleteIntegration = async (auth: AuthContext, id: string): Promise<void> => {
  const removed = await prisma.integration.deleteMany({ where: { id, organizationId: auth.organizationId } });
  if (!removed.count) throw notFound("Integration");
  await writeAudit(prisma, auth, "integration.removed", "Integration", id);
};

// Switches parts of the product on or off for the whole clinic group.
export const updateModules = async (auth: AuthContext, modulesOff: ModuleKey[]): Promise<void> => {
  await prisma.organization.update({ where: { id: auth.organizationId }, data: { modulesOff } });
  await writeAudit(prisma, auth, "settings.modules_changed", "Organization", auth.organizationId, { modulesOff });
};

const endsWith = (...endings: string[]): Prisma.AuditLogWhereInput => ({ OR: endings.map((ending) => ({ action: { endsWith: ending } })) });
const AUDIT_FILTERS: Record<(typeof AUDIT_GROUPS)[number], Prisma.AuditLogWhereInput> = {
  VIEW: endsWith("viewed", "downloaded", "emergency_access"), EXPORT: endsWith("exported"), SIGN_IN: { OR: [{ action: { startsWith: "auth." } }, { action: "portal.login" }] },
  EDIT: { NOT: { OR: [endsWith("viewed", "downloaded", "emergency_access", "exported"), { action: { startsWith: "auth." } }, { action: "portal.login" }] } },
};

// Finds everything that belongs to one patient, including visits, bookings and invoices.
const aboutPatient = async (patientId: string): Promise<Prisma.AuditLogWhereInput> => {
  const where = { patientId };
  const rows = await Promise.all([
    prisma.encounter.findMany({ where, select: { id: true } }), prisma.appointment.findMany({ where, select: { id: true } }), prisma.invoice.findMany({ where, select: { id: true } }), prisma.authorization.findMany({ where, select: { id: true } }), prisma.task.findMany({ where, select: { id: true } }),
  ]);
  return { entityId: { in: [patientId, ...rows.flat().map((row) => row.id)] } };
};

// Lists audit entries, newest first.
export const listAuditLogs = async (auth: AuthContext, query: AuditQuery) => {
  const where: Prisma.AuditLogWhereInput = { organizationId: auth.organizationId, userId: query.userId ?? undefined, entity: query.entity ?? undefined, AND: [query.action ? AUDIT_FILTERS[query.action] : {}, query.patientId ? await aboutPatient(query.patientId) : {}] };
  const [items, total] = await Promise.all([
    prisma.auditLog.findMany({ where, omit: { organizationId: true }, include: { user: { select: { firstName: true, lastName: true } } }, orderBy: { createdAt: "desc" }, ...toSkipTake(query) }),
    prisma.auditLog.count({ where }),
  ]);
  return toPage(items, total, query);
};
