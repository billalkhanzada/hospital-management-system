import { assertCan, assertLocation, type AuthContext } from "../../common/auth-context.js";
import { writeAudit } from "../../common/audit.js";
import { conflict, forbidden, invalid, notFound } from "../../common/errors.js";
import { toPage } from "../../common/pagination.js";
import { dateOnly } from "../../common/time.js";
import { inTransaction, prisma, type Db } from "../../database/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type { AccountStatus, TaskStatus } from "../../generated/prisma/enums.js";
import { sendInvitation } from "../auth/auth.operations.js";
import { assertPlanAllows } from "../platform/subscription.operations.js";
import { assertCanGrant } from "../roles/roles.operations.js";
import { toStaffMember } from "./users.mapper.js";
import * as repository from "./users.repository.js";
import type { CreateUserInput, UpdateUserInput, UserQuery } from "./users.schemas.js";

export const listUsers = async (auth: AuthContext, query: UserQuery) => {
  const { items, total } = await repository.findUsers(prisma, auth, query);
  return toPage(items.map(toStaffMember), total, query);
};

export const getUser = async (auth: AuthContext, id: string) => {
  const user = await repository.findUser(prisma, auth, id);
  if (!user) throw notFound("Staff member");
  return toStaffMember(user);
};

// Lists active colleagues for assignment menus, names only.
export const listAssignees = (auth: AuthContext) =>
  prisma.user.findMany({
    where: {
      organizationId: auth.organizationId, status: "ACTIVE",
      locations: auth.locationIds ? { some: { locationId: { in: auth.locationIds } } } : undefined,
    },
    select: { id: true, firstName: true, lastName: true }, orderBy: { firstName: "asc" }, take: 200,
  });

// Checks that roles and locations belong to the clinic and may be granted.
const assertAssignable = async (db: Db, auth: AuthContext, roleIds: string[], locationIds: string[]): Promise<void> => {
  const roles = await db.role.findMany({
    where: { id: { in: roleIds }, organizationId: auth.organizationId }, select: { permissions: { select: { permissionKey: true } } },
  });
  if (roles.length !== new Set(roleIds).size) throw invalid("Choose a valid role.", { roleIds: "Choose a valid role" });
  const permissions = roles.flatMap((role) => role.permissions.map((item) => item.permissionKey));
  assertCanGrant(auth, permissions);
  const found = await db.location.count({ where: { id: { in: locationIds }, organizationId: auth.organizationId } });
  if (found !== new Set(locationIds).size) throw invalid("Choose a valid location.", { locationIds: "Choose a valid location" });
  locationIds.forEach((id) => assertLocation(auth, id));
  if (!locationIds.length && !permissions.includes("locations.all")) {
    throw invalid("Choose at least one location.", { locationIds: "Choose at least one location" });
  }
};

// Loads a team member the current user is allowed to change.
const getManageableUser = async (auth: AuthContext, id: string) => {
  const user = await getUser(auth, id);
  if (id === auth.userId) throw forbidden("Ask another administrator to change your own account.");
  assertCanGrant(auth, await repository.findUserPermissions(prisma, id));
  return user;
};

// Creates an account and emails the person a link to set a password.
export const createUser = async (auth: AuthContext, input: CreateUserInput) => {
  if (input.doctor) assertCan(auth, "doctors.manage");
  await assertPlanAllows(auth.organizationId, "staff");
  await assertAssignable(prisma, auth, input.roleIds, input.locationIds);
  if (await prisma.user.findUnique({ where: { email: input.email }, select: { id: true } })) {
    throw conflict("This email is already in use.", { email: "This email is already in use" });
  }
  const { roleIds, locationIds, doctor, jobTitle, qualifications, joinedOn, ...account } = input;
  const user = await inTransaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        ...account, organizationId: auth.organizationId,
        roles: { create: roleIds.map((roleId) => ({ roleId })) },
        locations: { create: locationIds.map((locationId) => ({ locationId })) },
        staffProfile: { create: { jobTitle, qualifications, joinedOn: dateOnly(joinedOn) } },
        doctor: doctor ? { create: { ...doctor, organizationId: auth.organizationId } } : undefined,
      },
      select: { id: true, email: true, firstName: true, organization: { select: { name: true, brandColor: true, logoStoredName: true, phone: true, address: true, city: true } }, doctor: { select: { id: true } } },
    });
    await writeAudit(tx, auth, "user.created", "User", created.id, { roleIds, locationIds });
    return created;
  });
  await sendInvitation(user, user.organization);
  return { id: user.id, doctorId: user.doctor?.id ?? null };
};

// Updates details, roles and locations together.
export const updateUser = async (auth: AuthContext, id: string, input: UpdateUserInput): Promise<void> => {
  const current = await getManageableUser(auth, id);
  // Locations the editor cannot see are kept, not silently removed.
  const assigned = await prisma.userLocation.findMany({ where: { userId: id }, select: { locationId: true } });
  const hidden = assigned.map((row) => row.locationId).filter((locationId) => auth.locationIds && !auth.locationIds.includes(locationId));
  await assertAssignable(prisma, auth, input.roleIds, input.locationIds);
  const { roleIds, locationIds, jobTitle, qualifications, joinedOn, ...account } = input;
  const profile = { jobTitle, qualifications, joinedOn: dateOnly(joinedOn) };
  await inTransaction(async (tx) => {
    await tx.user.update({
      where: { id },
      data: {
        ...account,
        roles: { deleteMany: {}, create: roleIds.map((roleId) => ({ roleId })) },
        locations: { deleteMany: {}, create: [...new Set([...locationIds, ...hidden])].map((locationId) => ({ locationId })) },
        staffProfile: { upsert: { create: profile, update: profile } },
      },
    });
    await writeAudit(tx, auth, "user.updated", "User", id, { rolesBefore: current.roles.map((role) => role.id), roleIds, locationIds });
  });
};

// Returns the open tasks of a person who left to the queue of their role.
const releaseTasks = async (tx: Prisma.TransactionClient, userId: string, roleId?: string): Promise<void> => {
  const open = { assignedToId: userId, status: { in: ["OPEN", "IN_PROGRESS"] as TaskStatus[] } };
  await tx.task.updateMany({ where: { ...open, roleId: null }, data: { roleId } });
  await tx.task.updateMany({ where: open, data: { assignedToId: null, status: "OPEN" } });
};

// Activates or deactivates an account. Deactivation ends its sessions at once.
export const setUserStatus = async (auth: AuthContext, id: string, status: AccountStatus): Promise<void> => {
  const current = await getManageableUser(auth, id);
  if (status === "ACTIVE" && current.status !== "ACTIVE") await assertPlanAllows(auth.organizationId, "staff");
  await inTransaction(async (tx) => {
    await tx.user.update({ where: { id }, data: { status, failedLoginCount: 0, lockedUntil: null } });
    if (status === "INACTIVE") {
      await tx.session.deleteMany({ where: { userId: id } });
      await releaseTasks(tx, id, current.roles[0]?.id);
    }
    await writeAudit(tx, auth, status === "ACTIVE" ? "user.activated" : "user.deactivated", "User", id);
  });
};
