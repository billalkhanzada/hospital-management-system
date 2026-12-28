import { assertLocation, type AuthContext } from "../../common/auth-context.js";
import { writeAudit } from "../../common/audit.js";
import { conflict, notFound } from "../../common/errors.js";
import { inTransaction, prisma, type Db } from "../../database/prisma.js";
import { createToken } from "../../common/crypto.js";
import { assertPlanAllows } from "../platform/subscription.operations.js";
import * as repository from "./locations.repository.js";
import type { LocationInput } from "./locations.schemas.js";

export const listLocations = (auth: AuthContext) => repository.findLocations(prisma, auth.organizationId, auth.locationIds);

// Loads a location the user is allowed to work with.
export const getLocation = async (auth: AuthContext, id: string, db: Db = prisma) => {
  const location = await repository.findLocation(db, auth.organizationId, id);
  if (!location) throw notFound("Location");
  assertLocation(auth, id);
  return location;
};

// Loads a location that is open for new bookings, visits and invoices.
export const getActiveLocation = async (auth: AuthContext, id: string, db: Db = prisma) => {
  const location = await getLocation(auth, id, db);
  if (!location.isActive) throw conflict("This location is inactive.");
  return location;
};

// Creates a location. A creator without full access is assigned to it.
export const createLocation = async (auth: AuthContext, input: LocationInput) => {
  await assertPlanAllows(auth.organizationId, "locations");
  return inTransaction(async (tx) => {
    const location = await repository.createLocation(tx, auth.organizationId, input);
    if (auth.locationIds) await tx.userLocation.create({ data: { userId: auth.userId, locationId: location.id } });
    await writeAudit(tx, auth, "location.created", "Location", location.id);
    return location;
  });
};

// Creates a new address for the waiting-room screen. The old one stops working.
export const renewDisplayKey = async (auth: AuthContext, id: string): Promise<{ key: string }> => {
  await getLocation(auth, id);
  const key = createToken();
  await prisma.location.update({ where: { id }, data: { displayKey: key } });
  await writeAudit(prisma, auth, "location.screen_created", "Location", id);
  return { key };
};

export const updateLocation = async (auth: AuthContext, id: string, input: LocationInput) => {
  await getLocation(auth, id);
  return inTransaction(async (tx) => {
    const location = await repository.updateLocation(tx, id, input);
    await writeAudit(tx, auth, "location.updated", "Location", id);
    return location;
  });
};

// Opens or closes a location. Upcoming bookings must be moved first.
export const setLocationStatus = async (auth: AuthContext, id: string, isActive: boolean): Promise<void> => {
  const current = await getLocation(auth, id);
  if (isActive && !current.isActive) await assertPlanAllows(auth.organizationId, "locations");
  const upcoming = isActive ? 0 : await prisma.appointment.count({ where: { locationId: id, status: "SCHEDULED", startsAt: { gt: new Date() } } });
  if (upcoming) throw conflict(`Move or cancel ${upcoming} upcoming appointment(s) before deactivating this location.`);
  await prisma.location.update({ where: { id }, data: { isActive } });
  await writeAudit(prisma, auth, isActive ? "location.activated" : "location.deactivated", "Location", id);
};
