import { locationScope, type AuthContext } from "../../common/auth-context.js";
import { toSkipTake } from "../../common/pagination.js";
import type { Db } from "../../database/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type { UserQuery } from "./users.schemas.js";

const select = {
  id: true, email: true, firstName: true, lastName: true, phone: true, status: true, lastLoginAt: true, createdAt: true,
  staffProfile: { select: { jobTitle: true, qualifications: true, joinedOn: true } },
  doctor: { select: { id: true, specialty: true } },
  roles: { select: { role: { select: { id: true, name: true } } } },
  locations: { select: { location: { select: { id: true, name: true } } } },
} satisfies Prisma.UserSelect;

// Limits staff to the organization and the viewer's locations.
const userScope = (auth: AuthContext, locationId?: string | null): Prisma.UserWhereInput => {
  const scope = locationScope(auth, locationId);
  return { organizationId: auth.organizationId, locations: scope ? { some: { locationId: scope } } : undefined };
};

// Finds one page of staff and the total count.
export const findUsers = async (db: Db, auth: AuthContext, query: UserQuery) => {
  const where: Prisma.UserWhereInput = {
    ...userScope(auth, query.locationId), status: query.status,
    roles: query.roleId ? { some: { roleId: query.roleId } } : undefined,
    AND: query.search?.split(/\s+/).map((word) => ({
      OR: [{ firstName: { contains: word } }, { lastName: { contains: word } }, { email: { contains: word } }],
    })),
  };
  const [items, total] = await Promise.all([
    db.user.findMany({ where, select, orderBy: [{ status: "asc" }, { lastName: "asc" }], ...toSkipTake(query) }),
    db.user.count({ where }),
  ]);
  return { items, total };
};

export const findUser = (db: Db, auth: AuthContext, id: string) => db.user.findFirst({ where: { id, ...userScope(auth) }, select });

// Lists every permission a user currently holds.
export const findUserPermissions = async (db: Db, userId: string): Promise<string[]> => {
  const rows = await db.rolePermission.findMany({ where: { role: { users: { some: { userId } } } }, select: { permissionKey: true }, distinct: ["permissionKey"] });
  return rows.map((row) => row.permissionKey);
};
