import type { AuthContext } from "../../common/auth-context.js";
import { writeAudit } from "../../common/audit.js";
import { conflict, invalid, notFound } from "../../common/errors.js";
import { decrypt, encrypt } from "../../common/secrets.js";
import { env } from "../../config/env.js";
import { prisma } from "../../database/prisma.js";
import type { ConnectionKind } from "../../generated/prisma/enums.js";
import { validateInput } from "../../validators/yup.pipe.js";
import { stripeRequest } from "../payments-online/stripe.js";
import { connectionSchemas, type Configs } from "./connections.schemas.js";

export const toKind = (value: string): ConnectionKind => {
  if (value in connectionSchemas) return value as ConnectionKind;
  throw notFound("Connection");
};

// Lists which services are connected. Secrets are never returned.
export const listConnections = (auth: AuthContext) =>
  prisma.connection.findMany({ where: { organizationId: auth.organizationId }, select: { kind: true, hint: true, updatedAt: true } });

// Shows the addresses that Twilio and Stripe must call for this clinic.
export const listAddresses = ({ organizationId }: AuthContext) => {
  const address = (path: string): string => `${env.PUBLIC_API_URL}/webhooks/${path}/${organizationId}`;
  return { TWILIO: [{ label: "Incoming messages", url: address("messages") }, { label: "Incoming calls", url: address("calls") }], STRIPE: [{ label: "Payment events", url: address("stripe") }] };
};

// Loads and decrypts the credentials of one service.
export const findConnection = async <K extends ConnectionKind>(organizationId: string, kind: K): Promise<Configs[K] | null> => {
  const row = await prisma.connection.findUnique({ where: { organizationId_kind: { organizationId, kind } } });
  return row ? (JSON.parse(decrypt(row.config)) as Configs[K]) : null;
};

const firstSecret = (config: Configs[ConnectionKind]): string =>
  "accountSid" in config ? config.accountSid : config.secretKey;

export const saveConnection = async (auth: AuthContext, kind: ConnectionKind, body: unknown): Promise<void> => {
  const config = (await validateInput(connectionSchemas[kind] as never, body)) as Configs[ConnectionKind];
  const data = { config: encrypt(JSON.stringify(config)), hint: `Ends with ${firstSecret(config).slice(-4)}` };
  await prisma.connection.upsert({ where: { organizationId_kind: { organizationId: auth.organizationId, kind } }, create: { organizationId: auth.organizationId, kind, ...data }, update: data });
  await writeAudit(prisma, auth, "connection.saved", "Connection", null, { kind });
};

export const removeConnection = async (auth: AuthContext, kind: ConnectionKind): Promise<void> => {
  await prisma.connection.deleteMany({ where: { organizationId: auth.organizationId, kind } });
  await writeAudit(prisma, auth, "connection.removed", "Connection", null, { kind });
};

const checks: { [K in ConnectionKind]: (config: Configs[K]) => Promise<unknown> } = {
  TWILIO: async ({ accountSid, authToken }) => {
    const response = await fetch(`${env.TWILIO_API_URL}/2010-04-01/Accounts/${accountSid}.json`, { headers: { Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString("base64")}` }, signal: AbortSignal.timeout(10_000) });
    if (!response.ok) throw new Error(`Twilio answered ${response.status}`);
  },
  STRIPE: ({ secretKey }) => stripeRequest(secretKey, "GET", "/v1/balance"),
};

// Calls the service once to prove that the saved credentials work.
export const testConnection = async (auth: AuthContext, kind: ConnectionKind): Promise<void> => {
  const config = await findConnection(auth.organizationId, kind);
  if (!config) throw conflict("Save the connection first.");
  await checks[kind](config as never).catch(() => {
    throw invalid("The service did not accept these details. Check them and try again.");
  });
};
