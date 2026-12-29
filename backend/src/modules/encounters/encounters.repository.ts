import { locationScope, type AuthContext } from "../../common/auth-context.js";
import { toSkipTake } from "../../common/pagination.js";
import type { Db } from "../../database/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { openRecords } from "../patients/patients.repository.js";
import type { EncounterQuery, PrescriptionQuery } from "./encounters.schemas.js";

const people = {
  patient: { select: { id: true, firstName: true, lastName: true, patientNumber: true, dateOfBirth: true, gender: true } },
  doctor: { select: { id: true, user: { select: { firstName: true, lastName: true } } } },
  location: { select: { id: true, name: true, timezone: true } },
} as const;

const listSelect = {
  id: true, status: true, specialty: true, chiefComplaint: true, startedAt: true, signedAt: true, ...people,
} satisfies Prisma.EncounterSelect;

const prescriptionInclude = { items: { omit: { prescriptionId: true } }, doctor: { select: { ...people.doctor.select, qualifications: true, licenseNumber: true } } } as const;

export const encounterScope = (auth: AuthContext, locationId?: string | null): Prisma.EncounterWhereInput => ({
  organizationId: auth.organizationId, locationId: locationScope(auth, locationId), AND: [{ patient: openRecords(auth) }],
});

const nameSearch = (search?: string | null): Prisma.PatientWhereInput | undefined =>
  search ? { AND: search.split(/\s+/).map((word) => ({ OR: [{ firstName: { contains: word } }, { lastName: { contains: word } }, { patientNumber: { contains: word } }] })) } : undefined;

// Replaces the nested account with the doctor's name.
// Puts the name beside the other details of a doctor.
const toDoctor = <T extends { user: { firstName: string; lastName: string } }>({ user, ...doctor }: T): Omit<T, "user"> & T["user"] => ({ ...doctor, ...user });

export const withDoctorName = <T extends { doctor: { id: string; user: { firstName: string; lastName: string } } }>({ doctor, ...row }: T) => ({
  ...row, doctor: toDoctor(doctor),
});

// Finds one page of visits and the total count.
export const findEncounters = async (db: Db, auth: AuthContext, query: EncounterQuery) => {
  const where: Prisma.EncounterWhereInput = {
    ...encounterScope(auth, query.locationId), status: query.status, patientId: query.patientId ?? undefined,
    doctorId: query.doctorId ?? undefined, patient: nameSearch(query.search),
  };
  const [items, total] = await Promise.all([
    db.encounter.findMany({ where, select: listSelect, orderBy: { startedAt: "desc" }, ...toSkipTake(query) }),
    db.encounter.count({ where }),
  ]);
  return { items: items.map(withDoctorName), total };
};

// Loads a visit with everything recorded during it.
export const findEncounter = (db: Db, auth: AuthContext, id: string) =>
  db.encounter.findFirst({
    where: { id, ...encounterScope(auth) },
    omit: { organizationId: true },
    include: {
      ...people,
      vitals: { orderBy: { recordedAt: "desc" } }, diagnoses: { orderBy: { createdAt: "asc" } }, procedures: { select: { id: true, code: true, name: true, units: true }, orderBy: { createdAt: "asc" } }, treatmentPlans: { orderBy: { createdAt: "asc" } },
      addenda: { orderBy: { createdAt: "asc" } }, prescriptions: { include: prescriptionInclude, orderBy: { createdAt: "desc" } },
      submissions: { include: { form: { select: { id: true, key: true, name: true, version: true, fields: true } } }, orderBy: { createdAt: "desc" } },
      _count: { select: { revisions: true } },
    },
  });

// Finds one page of prescriptions and the total count.
export const findPrescriptions = async (db: Db, auth: AuthContext, query: PrescriptionQuery) => {
  const where: Prisma.PrescriptionWhereInput = {
    encounter: encounterScope(auth, query.locationId), status: query.status, patientId: query.patientId ?? undefined, patient: nameSearch(query.search),
  };
  const [items, total] = await Promise.all([
    db.prescription.findMany({ where, include: { ...prescriptionInclude, patient: people.patient }, orderBy: { createdAt: "desc" }, ...toSkipTake(query) }),
    db.prescription.count({ where }),
  ]);
  return { items: items.map(withDoctorName), total };
};
