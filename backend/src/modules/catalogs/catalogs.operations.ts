import { can, type AuthContext } from "../../common/auth-context.js";
import { writeAudit } from "../../common/audit.js";
import { conflict, forbidden, notFound } from "../../common/errors.js";
import type { PermissionKey } from "../../common/permissions.js";
import { prisma } from "../../database/prisma.js";
import { Prisma } from "../../generated/prisma/client.js";
import { validateInput } from "../../validators/yup.pipe.js";
import { CATALOGS, getCatalogDefinition, type CatalogKind, type CatalogRow } from "./catalogs.registry.js";

// Finds the list and checks that the user holds one of its permissions.
const openCatalog = (auth: AuthContext, kind: string, access: "view" | "manage") => {
  if (!Object.hasOwn(CATALOGS, kind)) throw notFound("List");
  const catalog = getCatalogDefinition(kind as CatalogKind);
  const allowed: PermissionKey[] = access === "view" ? [...catalog.view, ...catalog.manage] : catalog.manage;
  if (!allowed.some((key) => can(auth, key))) throw forbidden();
  return catalog;
};

const explainDuplicate = (error: unknown): never => {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") throw conflict("An entry with this name or code already exists.");
  throw error;
};

export const listEntries = (auth: AuthContext, kind: string): Promise<CatalogRow[]> =>
  openCatalog(auth, kind, "view").table.findMany({ where: { organizationId: auth.organizationId }, omit: { organizationId: true }, orderBy: { id: "asc" } });

export const createEntry = async (auth: AuthContext, kind: string, body: unknown): Promise<{ id: string }> => {
  const { table, schema, label } = openCatalog(auth, kind, "manage");
  const data = await validateInput(schema, body);
  const { id } = await table.create({ data: { ...data, organizationId: auth.organizationId } }).catch(explainDuplicate);
  await writeAudit(prisma, auth, "catalog.created", label, id);
  return { id };
};

export const updateEntry = async (auth: AuthContext, kind: string, id: string, body: unknown): Promise<void> => {
  const { table, schema, label, isVersioned } = openCatalog(auth, kind, "manage");
  const data = await validateInput(schema, body);
  const changed = await table.updateMany({ where: { id, organizationId: auth.organizationId }, data: isVersioned ? { ...data, version: { increment: 1 } } : data }).catch(explainDuplicate);
  if (!changed.count) throw notFound(label);
  await writeAudit(prisma, auth, "catalog.updated", label, id);
};

// Deletes entries that no record points to. Other entries are switched off instead.
export const removeEntry = async (auth: AuthContext, kind: string, id: string): Promise<void> => {
  const { table, label, removable } = openCatalog(auth, kind, "manage");
  if (!removable) throw conflict("Switch this entry off instead. Records may still use it.");
  const removed = await table.deleteMany({ where: { id, organizationId: auth.organizationId } });
  if (!removed.count) throw notFound(label);
  await writeAudit(prisma, auth, "catalog.removed", label, id);
};
