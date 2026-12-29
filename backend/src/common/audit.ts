import type { Db } from "../database/prisma.js";
import type { Prisma } from "../generated/prisma/client.js";
import type { AuthContext } from "./auth-context.js";

type Actor = Pick<AuthContext, "organizationId"> & { userId: string | null };

// Records who did what. Never pass patient or clinical text in detail.
export const writeAudit = async (
  db: Db, actor: Actor, action: string, entity: string, entityId: string | null, detail?: Prisma.InputJsonObject,
): Promise<void> => {
  await db.auditLog.create({
    data: { organizationId: actor.organizationId, userId: actor.userId || null, action, entity, entityId, detail },
  });
};
