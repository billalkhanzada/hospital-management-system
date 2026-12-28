import type { Db } from "../database/prisma.js";
import type { LinkKind } from "../generated/prisma/enums.js";
import { env } from "../config/env.js";
import { createToken, sha256 } from "./crypto.js";
import { appError } from "./errors.js";
import { DAY } from "./time.js";

const PATHS: Record<LinkKind, string> = { APPOINTMENT: "/my-appointment", FORM: "/form", FEEDBACK: "/feedback" };

// Creates a private web address for one record. Only its hash is stored.
export const createAccessLink = async (db: Db, organizationId: string, kind: LinkKind, referenceId: string, days: number): Promise<string> => {
  const token = createToken();
  await db.accessLink.create({ data: { organizationId, kind, referenceId, tokenHash: sha256(token), expiresAt: new Date(Date.now() + days * DAY) } });
  return `${env.WEB_ORIGIN}${PATHS[kind]}#token=${token}`;
};

// Finds the record behind a link, or explains that the link is no longer valid.
export const openAccessLink = async (db: Db, kind: LinkKind, token: string | undefined) => {
  const link = token ? await db.accessLink.findUnique({ where: { tokenHash: sha256(token) } }) : null;
  if (!link || link.kind !== kind || link.expiresAt <= new Date()) throw appError(404, "LINK_INVALID", "This link has expired or is not valid. Please contact the clinic.");
  return link;
};
