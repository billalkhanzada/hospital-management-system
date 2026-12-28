import type { Db } from "../../database/prisma.js";
import type { LocationInput } from "./locations.schemas.js";

// The screen key works like a password, so location lists never return it.
const omit = { displayKey: true } as const;

const include = {
  hours: { select: { weekday: true, opensAt: true, closesAt: true }, orderBy: { weekday: "asc" } },
  _count: { select: { users: true } },
} as const;

// Lists the organization's locations that the user may see.
export const findLocations = (db: Db, organizationId: string, ids: string[] | null) =>
  db.location.findMany({ where: { organizationId, id: ids ? { in: ids } : undefined }, include, omit, orderBy: [{ isActive: "desc" }, { name: "asc" }] });

export const findLocation = (db: Db, organizationId: string, id: string) =>
  db.location.findFirst({ where: { id, organizationId }, include, omit });

// Creates a location with its opening hours.
export const createLocation = (db: Db, organizationId: string, { hours, ...data }: LocationInput) =>
  db.location.create({ data: { ...data, organizationId, hours: { create: hours } }, include, omit });

// Replaces a location's details and opening hours.
export const updateLocation = (db: Db, id: string, { hours, ...data }: LocationInput) =>
  db.location.update({ where: { id }, data: { ...data, hours: { deleteMany: {}, create: hours } }, include, omit });
