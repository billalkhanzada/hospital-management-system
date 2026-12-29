import type { Prisma } from "../../generated/prisma/client.js";
import type { AuthContext } from "../../common/auth-context.js";
import { writeAudit } from "../../common/audit.js";
import { conflict, forbidden, notFound } from "../../common/errors.js";
import { inTransaction, prisma } from "../../database/prisma.js";
import { ADMIN_ROLE, CLINICAL_PERMISSIONS } from "../../common/permissions.js";
import type { RoleInput } from "./roles.schemas.js";

const include = { permissions: { select: { permissionKey: true } }, _count: { select: { users: true } } } as const satisfies Prisma.RoleInclude;

export const listPermissions = () => prisma.permission.findMany({ orderBy: [{ module: "asc" }, { key: "asc" }] });

// Lists roles with their permissions and number of members.
export const listRoles = async (auth: AuthContext) => {
  const roles = await prisma.role.findMany({ where: { organizationId: auth.organizationId }, include, orderBy: [{ isSystem: "desc" }, { createdAt: "asc" }] });
  return roles.map(({ permissions, _count, ...role }) => ({
    id: role.id, name: role.name, description: role.description, isSystem: role.isSystem,
    permissions: permissions.map((item) => item.permissionKey), userCount: _count.users,
  }));
};

// Nobody can grant or edit access that they do not hold themselves.
const assertHolds = (auth: AuthContext, keys: string[]): void => {
  if (!keys.every((key) => auth.permissions.has(key))) throw forbidden("You cannot manage access that you do not have yourself.");
};

// Used when editing a role or giving it to someone else. People who manage roles may also give clinical rights,
// but not together with role management: that would create an account stronger than their own.
export const assertCanGrant = (auth: AuthContext, keys: string[]): void => {
  const clinical: string[] = auth.permissions.has("roles.manage") && !keys.includes("roles.manage") ? CLINICAL_PERMISSIONS : [];
  assertHolds(auth, keys.filter((key) => !clinical.includes(key)));
};

export const createRole = async (auth: AuthContext, input: RoleInput) => {
  assertCanGrant(auth, input.permissions);
  return inTransaction(async (tx) => {
    const role = await tx.role.create({
      data: {
        organizationId: auth.organizationId, name: input.name, description: input.description,
        permissions: { create: input.permissions.map((permissionKey) => ({ permissionKey })) },
      },
    });
    await writeAudit(tx, auth, "role.created", "Role", role.id, { permissions: input.permissions });
    return { id: role.id };
  });
};

// Updates a role. The Group admin role is fixed so the clinic cannot lock itself out.
export const updateRole = async (auth: AuthContext, id: string, input: RoleInput): Promise<void> => {
  const role = await prisma.role.findFirst({ where: { id, organizationId: auth.organizationId }, include });
  if (!role) throw notFound("Role");
  if (role.isSystem && role.name === ADMIN_ROLE) throw forbidden("The Group admin role cannot be changed.");
  if (role.isSystem && role.name !== input.name) throw conflict("Built-in roles keep their name.", { name: "Built-in roles keep their name" });
  const before = role.permissions.map((item) => item.permissionKey);
  assertCanGrant(auth, [...before, ...input.permissions]);
  await inTransaction(async (tx) => {
    await tx.role.update({
      where: { id },
      data: {
        name: input.name, description: input.description,
        permissions: { deleteMany: {}, create: input.permissions.map((permissionKey) => ({ permissionKey })) },
      },
    });
    const added = input.permissions.filter((key) => !before.includes(key));
    const removed = before.filter((key) => !input.permissions.includes(key as never));
    await writeAudit(tx, auth, "role.updated", "Role", id, { added, removed });
  });
};

// Deletes a custom role that nobody uses.
export const deleteRole = async (auth: AuthContext, id: string): Promise<void> => {
  const role = await prisma.role.findFirst({ where: { id, organizationId: auth.organizationId }, include });
  if (!role) throw notFound("Role");
  if (role.isSystem) throw forbidden("Built-in roles cannot be deleted.");
  if (role._count.users) throw conflict("Move the people in this role to another role first.");
  if (await prisma.visitTypeStep.count({ where: { roleId: id } })) throw conflict("A visit type uses this role in its steps. Change those steps first.");
  await prisma.task.updateMany({ where: { roleId: id }, data: { roleId: null } });
  await prisma.role.delete({ where: { id } });
  await writeAudit(prisma, auth, "role.deleted", "Role", id);
};
