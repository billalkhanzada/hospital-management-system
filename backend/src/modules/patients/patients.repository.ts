import { can, locationScope, type AuthContext } from "../../common/auth-context.js";
import { toSkipTake } from "../../common/pagination.js";
import type { Db } from "../../database/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type { PatientQuery } from "./patients.schemas.js";

const listSelect = {
  id: true, patientNumber: true, firstName: true, lastName: true, dateOfBirth: true, gender: true, phone: true,
  archivedAt: true, createdAt: true, isRestricted: true, location: { select: { id: true, name: true } },
} satisfies Prisma.PatientSelect;

// Hides restricted records, except from their own doctors and from people with permission or emergency access.
export const openRecords = (auth: AuthContext): Prisma.PatientWhereInput => {
  if (!auth.userId || can(auth, "records.restricted")) return {};
  const treating = auth.doctorId ? [{ appointments: { some: { doctorId: auth.doctorId } } }, { encounters: { some: { doctorId: auth.doctorId } } }] : [];
  return { OR: [{ isRestricted: false }, { emergencyAccesses: { some: { userId: auth.userId, expiresAt: { gt: new Date() } } } }, ...treating] };
};

// A patient is visible at the home location and wherever they have an appointment.
export const patientScope = (auth: AuthContext, locationId?: string | null): Prisma.PatientWhereInput => {
  const scope = locationScope(auth, locationId);
  return { organizationId: auth.organizationId, OR: scope ? [{ locationId: scope }, { appointments: { some: { locationId: scope } } }] : undefined };
};

// Matches each search word against name, phone, email or patient number.
const searchFilter = (search?: string | null): Prisma.PatientWhereInput[] =>
  (search?.split(/\s+/) ?? []).map((word) => ({
    OR: [{ firstName: { contains: word } }, { lastName: { contains: word } }, { phone: { contains: word } }, { email: { startsWith: word } }, { patientNumber: { contains: word } }],
  }));

// Finds one page of patients and the total count.
export const findPatients = async (db: Db, auth: AuthContext, query: PatientQuery) => {
  const where: Prisma.PatientWhereInput = {
    ...patientScope(auth, query.locationId), gender: query.gender, archivedAt: query.archived ? { not: null } : null, AND: searchFilter(query.search),
  };
  const [items, total] = await Promise.all([
    db.patient.findMany({ where, select: listSelect, orderBy: { createdAt: "desc" }, ...toSkipTake(query) }),
    db.patient.count({ where }),
  ]);
  return { items, total };
};

export const findPatient = (db: Db, auth: AuthContext, id: string, allowRestricted = false) =>
  db.patient.findFirst({ where: { id, ...patientScope(auth), AND: allowRestricted ? [] : [openRecords(auth)] }, omit: { identityKey: true, organizationId: true, separateFrom: true }, include: { location: { select: { id: true, name: true } } } });
