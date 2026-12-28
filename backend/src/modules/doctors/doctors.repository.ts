import { locationScope, type AuthContext } from "../../common/auth-context.js";
import { toSkipTake } from "../../common/pagination.js";
import type { Db } from "../../database/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type { DoctorQuery } from "./doctors.schemas.js";

const select = {
  id: true, specialty: true, qualifications: true, licenseNumber: true, consultationFee: true, bio: true, acceptsOnline: true,
  user: {
    select: {
      id: true, firstName: true, lastName: true, email: true, phone: true, status: true,
      locations: { select: { location: { select: { id: true, name: true } } } },
    },
  },
} satisfies Prisma.DoctorSelect;

// Limits doctors to the organization and to locations the viewer can use.
export const doctorScope = (auth: AuthContext, locationId?: string | null): Prisma.DoctorWhereInput => {
  const scope = locationScope(auth, locationId);
  return { organizationId: auth.organizationId, user: scope ? { locations: { some: { locationId: scope } } } : undefined };
};

// Finds one page of doctors and the total count.
export const findDoctors = async (db: Db, auth: AuthContext, query: DoctorQuery) => {
  const where: Prisma.DoctorWhereInput = {
    specialty: query.specialty,
    AND: [
      doctorScope(auth, query.locationId),
      ...(query.activeOnly ? [{ user: { status: "ACTIVE" as const } }] : []),
      ...(query.search?.split(/\s+/) ?? []).map((word) => ({ user: { OR: [{ firstName: { contains: word } }, { lastName: { contains: word } }] } })),
    ],
  };
  const [items, total] = await Promise.all([
    db.doctor.findMany({ where, select, orderBy: { user: { lastName: "asc" } }, ...toSkipTake(query) }),
    db.doctor.count({ where }),
  ]);
  return { items, total };
};

export const findDoctor = (db: Db, auth: AuthContext, id: string) =>
  db.doctor.findFirst({
    where: { id, ...doctorScope(auth) },
    select: {
      ...select,
      schedules: { select: { id: true, locationId: true, weekday: true, startsAt: true, endsAt: true }, orderBy: [{ weekday: "asc" }, { startsAt: "asc" }] },
      timeOff: { where: { endsAt: { gt: new Date() } }, orderBy: { startsAt: "asc" }, take: 50 },
    },
  });

type DoctorBase = Prisma.DoctorGetPayload<{ select: typeof select }>;

// Merges the account and doctor details into one flat record.
export const toDoctor = <T extends DoctorBase>({ user, ...doctor }: T) => ({
  ...doctor, userId: user.id, firstName: user.firstName, lastName: user.lastName, email: user.email, phone: user.phone,
  status: user.status, locations: user.locations.map((row) => row.location),
});
