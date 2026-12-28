import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import type { AuthContext } from "../../common/auth-context.js";
import { writeAudit } from "../../common/audit.js";
import { invalid, notFound } from "../../common/errors.js";
import { toPage, toSkipTake } from "../../common/pagination.js";
import { inTransaction, prisma } from "../../database/prisma.js";
import { env } from "../../config/env.js";
import { detectType } from "../patients/documents.operations.js";
import type { AuditQuery, IntegrationInput, SettingsInput } from "./settings.schemas.js";

export const getSettings = (auth: AuthContext) =>
  prisma.organization.findUniqueOrThrow({ where: { id: auth.organizationId }, omit: { id: true, createdAt: true, updatedAt: true, stripeCustomerId: true, stripeSubscriptionId: true, logoStoredName: true } });

export const updateSettings = (auth: AuthContext, input: SettingsInput): Promise<void> =>
  inTransaction(async (tx) => {
    await tx.organization.update({ where: { id: auth.organizationId }, data: input });
    await writeAudit(tx, auth, "settings.updated", "Organization", auth.organizationId);
  });

// Stores a new clinic logo and removes the old file.
export const saveLogo = async (auth: AuthContext, file: { buffer: Buffer } | undefined): Promise<void> => {
  const type = file && detectType(file.buffer);
  if (!type || type.extension === "pdf") throw invalid("Choose a PNG or JPG picture up to 1 MB.", { file: "Choose a PNG or JPG picture up to 1 MB" });
  const folder = resolve(env.UPLOAD_DIR);
  const logoStoredName = `${randomUUID()}.${type.extension}`;
  await mkdir(folder, { recursive: true });
  await writeFile(join(folder, logoStoredName), file.buffer, { flag: "wx", mode: 0o600 });
  const previous = await prisma.organization.findUniqueOrThrow({ where: { id: auth.organizationId }, select: { logoStoredName: true } });
  await prisma.organization.update({ where: { id: auth.organizationId }, data: { logoStoredName } });
  if (previous.logoStoredName) await unlink(join(folder, previous.logoStoredName)).catch(() => undefined);
  await writeAudit(prisma, auth, "settings.logo_changed", "Organization", auth.organizationId);
};

export const listIntegrations = (auth: AuthContext) =>
  prisma.integration.findMany({ where: { organizationId: auth.organizationId }, omit: { organizationId: true }, orderBy: { createdAt: "asc" } });

// Saves connection details. This does not contact the other system.
export const saveIntegration = async (auth: AuthContext, input: IntegrationInput) => {
  const { provider, ...details } = input;
  const integration = await prisma.integration.upsert({
    where: { organizationId_provider: { organizationId: auth.organizationId, provider } },
    create: { ...input, organizationId: auth.organizationId }, update: details, select: { id: true },
  });
  await writeAudit(prisma, auth, "integration.saved", "Integration", integration.id, { provider });
  return integration;
};

export const deleteIntegration = async (auth: AuthContext, id: string): Promise<void> => {
  const removed = await prisma.integration.deleteMany({ where: { id, organizationId: auth.organizationId } });
  if (!removed.count) throw notFound("Integration");
  await writeAudit(prisma, auth, "integration.removed", "Integration", id);
};

// Lists audit entries, newest first.
export const listAuditLogs = async (auth: AuthContext, query: AuditQuery) => {
  const where = { organizationId: auth.organizationId, userId: query.userId ?? undefined, entity: query.entity ?? undefined };
  const [items, total] = await Promise.all([
    prisma.auditLog.findMany({ where, omit: { organizationId: true }, include: { user: { select: { firstName: true, lastName: true } } }, orderBy: { createdAt: "desc" }, ...toSkipTake(query) }),
    prisma.auditLog.count({ where }),
  ]);
  return toPage(items, total, query);
};
