import { lookup } from "node:dns/promises";
import { BlockList } from "node:net";
import { Logger } from "@nestjs/common";
import * as Yup from "yup";
import type { AuthContext } from "../../common/auth-context.js";
import { writeAudit } from "../../common/audit.js";
import { sha256 } from "../../common/crypto.js";
import { conflict, notFound } from "../../common/errors.js";
import { pageFields, toPage, toSkipTake } from "../../common/pagination.js";
import { decrypt } from "../../common/secrets.js";
import { env } from "../../config/env.js";
import { prisma } from "../../database/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { SyncStatus } from "../../generated/prisma/enums.js";
import { choice, optionalId } from "../../validators/fields.js";
import { toAppointmentResource, toEncounterResource, toPatientResource, type Resource } from "../interop/fhir-resources.js";

export const syncQuerySchema = Yup.object({ ...pageFields, integrationId: optionalId("System"), status: choice(SyncStatus, "Status") });

const logger = new Logger("Sync");
const MAX_ATTEMPTS = 5;
const BATCH = 100;
const CHUNK = 1000;
const TYPES = ["Patient", "Appointment", "Encounter"] as const;
type ResourceType = (typeof TYPES)[number];
type Connection = Prisma.IntegrationModel;

const privateNetworks = new BlockList();
for (const [address, bits] of [["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.168.0.0", 16], ["224.0.0.0", 3]] as const) privateNetworks.addSubnet(address, bits);
for (const [address, bits] of [["::", 127], ["fc00::", 7], ["fe80::", 10], ["::ffff:0:0", 96]] as const) privateNetworks.addSubnet(address, bits, "ipv6");

// Stops an address in the settings from reaching the server's own network.
const assertPublicAddress = async (address: string): Promise<void> => {
  if (!env.isProduction) return;
  const found = await lookup(new URL(address).hostname.replace(/^\[|\]$/g, ""), { all: true });
  if (found.some((item) => privateNetworks.check(item.address, item.family === 6 ? "ipv6" : "ipv4"))) throw new Error("This address is inside a private network.");
};

// Finds records that changed since the last look. Restricted records are never sent.
const findChanged = (organizationId: string, since: Date): Record<ResourceType, () => Promise<{ id: string }[]>> => ({
  Patient: () => prisma.patient.findMany({ where: { organizationId, isRestricted: false, updatedAt: { gte: since } }, select: { id: true } }),
  Appointment: () => prisma.appointment.findMany({ where: { organizationId, patient: { isRestricted: false }, updatedAt: { gte: since } }, select: { id: true } }),
  Encounter: () => prisma.encounter.findMany({ where: { organizationId, status: "SIGNED", patient: { isRestricted: false }, updatedAt: { gte: since } }, select: { id: true } }),
});

// Puts changed records in the queue. A record that is already there is not added twice.
const collectChanges = async ({ id: integrationId, organizationId, scannedAt }: Connection): Promise<void> => {
  const startedAt = new Date();
  const load = findChanged(organizationId, scannedAt ?? new Date(0));
  for (const resourceType of TYPES) {
    const ids = (await load[resourceType]()).map((row) => row.id);
    for (let index = 0; index < ids.length; index += CHUNK) {
      const part = ids.slice(index, index + CHUNK);
      await prisma.syncItem.updateMany({ where: { integrationId, resourceType, resourceId: { in: part }, status: { not: "WAITING" } }, data: { status: "WAITING", attempts: 0, nextTryAt: startedAt, error: null } });
      await prisma.syncItem.createMany({ data: part.map((resourceId) => ({ organizationId, integrationId, resourceType, resourceId })), skipDuplicates: true });
    }
  }
  await prisma.integration.update({ where: { id: integrationId }, data: { scannedAt: startedAt } });
};

const loadResource = async (type: string, organizationId: string, id: string): Promise<Resource | null> => {
  if (type === "Patient") {
    const row = await prisma.patient.findFirst({ where: { id, organizationId, isRestricted: false } });
    return row && toPatientResource(row);
  }
  if (type === "Appointment") {
    const row = await prisma.appointment.findFirst({ where: { id, organizationId, patient: { isRestricted: false } } });
    return row && toAppointmentResource(row);
  }
  const row = await prisma.encounter.findFirst({ where: { id, organizationId, status: "SIGNED", patient: { isRestricted: false } }, include: { diagnoses: { select: { code: true, description: true } } } });
  return row && toEncounterResource(row);
};

// Sends one record under its own id, so sending it again replaces it instead of adding a copy.
const sendItem = async (connection: Connection, item: Prisma.SyncItemModel): Promise<void> => {
  const resource = await loadResource(item.resourceType, item.organizationId, item.resourceId);
  if (!resource) { await prisma.syncItem.delete({ where: { id: item.id } }); return; }
  const body = JSON.stringify(resource);
  const sentHash = sha256(body);
  if (sentHash !== item.sentHash) {
    const address = `${(connection.baseUrl ?? "").replace(/\/+$/, "")}/${item.resourceType}/${item.resourceId}`;
    await assertPublicAddress(address);
    const response = await fetch(address, {
      method: "PUT", body, redirect: "error", signal: AbortSignal.timeout(15_000),
      headers: { "Content-Type": "application/fhir+json", "Idempotency-Key": sentHash, ...(connection.secret && { Authorization: `Bearer ${decrypt(connection.secret)}` }) },
    });
    await response.body?.cancel();
    if (!response.ok) throw new Error(`The other system answered ${response.status}.`);
    await writeAudit(prisma, { organizationId: item.organizationId, userId: null }, "sync.exported", item.resourceType, item.resourceId, { system: connection.displayName });
  }
  await prisma.syncItem.update({ where: { id: item.id }, data: { status: "SENT", sentHash, sentAt: new Date(), error: null } });
};

const explain = (error: unknown): string =>
  error instanceof Error && /answered|private network/.test(error.message) ? error.message : "The other system could not be reached.";

// Sends what is due. Failures wait longer each time and stop after five tries.
const sendWaiting = async (connection: Connection): Promise<void> => {
  const items = await prisma.syncItem.findMany({ where: { integrationId: connection.id, status: "WAITING", nextTryAt: { lte: new Date() } }, orderBy: { createdAt: "asc" }, take: BATCH });
  for (const item of items) {
    const attempts = item.attempts + 1;
    // Claiming first means two workers never send the same record at once.
    const claimed = await prisma.syncItem.updateMany({ where: { id: item.id, status: "WAITING", attempts: item.attempts }, data: { attempts, nextTryAt: new Date(Date.now() + 2 ** attempts * 60_000) } });
    if (!claimed.count) continue;
    await sendItem(connection, item).catch(async (error: unknown) => {
      logger.warn(`${item.resourceType} was not sent: ${explain(error)}`);
      await prisma.syncItem.update({ where: { id: item.id }, data: { status: attempts >= MAX_ATTEMPTS ? "FAILED" : "WAITING", error: explain(error) } });
    });
  }
};

const runConnection = async (connection: Connection): Promise<void> => {
  await collectChanges(connection);
  await sendWaiting(connection);
};

// Runs every active connection of one clinic. A problem with one does not stop the others.
export const syncClinic = async (organizationId: string): Promise<void> => {
  for (const connection of await prisma.integration.findMany({ where: { organizationId, isActive: true } })) {
    await runConnection(connection).catch((error: unknown) => logger.error(`Connection failed: ${error instanceof Error ? error.message : "unknown"}`));
  }
};

const getConnection = async (auth: AuthContext, id: string): Promise<Connection> => {
  const connection = await prisma.integration.findFirst({ where: { id, organizationId: auth.organizationId } });
  if (!connection) throw notFound("Integration");
  if (!connection.isActive) throw conflict("Switch this connection on first.");
  return connection;
};

export const syncNow = async (auth: AuthContext, id: string): Promise<void> => {
  await runConnection(await getConnection(auth, id));
  await writeAudit(prisma, auth, "integration.run", "Integration", id);
};

// Tries every failed record of a connection again.
export const retryFailed = async (auth: AuthContext, id: string): Promise<void> => {
  const connection = await getConnection(auth, id);
  await prisma.syncItem.updateMany({ where: { integrationId: id, error: { not: null }, status: { in: ["WAITING", "FAILED"] } }, data: { status: "WAITING", attempts: 0, nextTryAt: new Date() } });
  await writeAudit(prisma, auth, "integration.retried", "Integration", id);
  await sendWaiting(connection);
};

// Shows the queue without patient names, because it is read by administrators.
export const listSyncItems = async (auth: AuthContext, query: Yup.InferType<typeof syncQuerySchema>) => {
  const where: Prisma.SyncItemWhereInput = { organizationId: auth.organizationId, integrationId: query.integrationId ?? undefined, status: query.status };
  const [items, total] = await Promise.all([
    prisma.syncItem.findMany({ where, select: { id: true, resourceType: true, resourceId: true, status: true, attempts: true, nextTryAt: true, error: true, sentAt: true, updatedAt: true, integration: { select: { id: true, displayName: true } } }, orderBy: { updatedAt: "desc" }, ...toSkipTake(query) }),
    prisma.syncItem.count({ where }),
  ]);
  return toPage(items, total, query);
};
