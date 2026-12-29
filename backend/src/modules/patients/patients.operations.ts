import type { AuthContext } from "../../common/auth-context.js";
import { writeAudit } from "../../common/audit.js";
import { sha256 } from "../../common/crypto.js";
import { appError, conflict, notFound } from "../../common/errors.js";
import { toPage } from "../../common/pagination.js";
import { nextNumber } from "../../common/sequence.js";
import { inTransaction, prisma, type Db } from "../../database/prisma.js";
import { Prisma } from "../../generated/prisma/client.js";
import type { HistoryStatus } from "../../generated/prisma/enums.js";
import { getActiveLocation } from "../locations/locations.operations.js";
import * as repository from "./patients.repository.js";
import type { HistoryInput, PatientInput, PatientQuery } from "./patients.schemas.js";

export const listPatients = async (auth: AuthContext, query: PatientQuery) => {
  const { items, total } = await repository.findPatients(prisma, auth, query);
  return toPage(items, total, query);
};

// Loads a patient the user is allowed to see.
export const getPatient = async (auth: AuthContext, id: string, db: Db = prisma, allowRestricted = false) => {
  const patient = await repository.findPatient(db, auth, id, allowRestricted);
  if (patient) return patient;
  if (await db.patient.count({ where: { id, ...repository.patientScope(auth) } })) throw appError(403, "RESTRICTED", "This record is restricted. Give a reason to open it in an emergency.");
  throw notFound("Patient");
};

// Loads a patient who can receive new bookings, visits and invoices.
export const getActivePatient = async (auth: AuthContext, id: string, db: Db = prisma, allowRestricted = false) => {
  const patient = await getPatient(auth, id, db, allowRestricted);
  if (patient.archivedAt) throw conflict("This patient is archived. Restore the record first.");
  return patient;
};

// Identifies the same person by name, birth date and phone.
export const toIdentityKey = (input: Pick<PatientInput, "firstName" | "lastName" | "dateOfBirth" | "phone">): string =>
  sha256([input.firstName, input.lastName, input.dateOfBirth, input.phone.replace(/\D/g, "")].join("|").toLowerCase());

const toRecord = (input: PatientInput) => ({ ...input, dateOfBirth: new Date(`${input.dateOfBirth}T00:00:00Z`), identityKey: toIdentityKey(input) });

// Explains the unique-key error in words a receptionist understands.
const explainDuplicate = (error: unknown): never => {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
    if (JSON.stringify(error.meta ?? {}).includes("externalId")) throw conflict("Another patient already has this ID from the other system.", { externalId: "Already used" });
    throw conflict("A patient with this name, date of birth and phone number is already registered.");
  }
  throw error;
};

export const createPatient = async (auth: AuthContext, input: PatientInput) => {
  await getActiveLocation(auth, input.locationId);
  return inTransaction(async (tx) => {
    const patientNumber = await nextNumber(tx, auth.organizationId, "patient");
    const patient = await tx.patient.create({ data: { ...toRecord(input), patientNumber, organizationId: auth.organizationId }, select: { id: true, patientNumber: true } });
    await writeAudit(tx, auth, "patient.created", "Patient", patient.id);
    return patient;
  }).catch(explainDuplicate);
};

export const updatePatient = async (auth: AuthContext, id: string, input: PatientInput): Promise<void> => {
  const patient = await getActivePatient(auth, id);
  if (patient.locationId !== input.locationId) await getActiveLocation(auth, input.locationId);
  await inTransaction(async (tx) => {
    await tx.patient.update({ where: { id }, data: toRecord(input) });
    await writeAudit(tx, auth, "patient.updated", "Patient", id);
  }).catch(explainDuplicate);
};

// Archives or restores a patient. Records are never deleted.
export const setPatientArchived = async (auth: AuthContext, id: string, archived: boolean): Promise<void> => {
  await getPatient(auth, id);
  const upcoming = archived ? await prisma.appointment.count({ where: { patientId: id, status: { in: ["SCHEDULED", "CHECKED_IN", "IN_PROGRESS"] } } }) : 0;
  if (upcoming) throw conflict(`Cancel or complete ${upcoming} open appointment(s) before archiving.`);
  await prisma.patient.update({ where: { id }, data: { archivedAt: archived ? new Date() : null } });
  await writeAudit(prisma, auth, archived ? "patient.archived" : "patient.restored", "Patient", id);
};

export const listHistory = async (auth: AuthContext, patientId: string) => {
  await getPatient(auth, patientId);
  return prisma.patientMedicalHistory.findMany({ where: { patientId }, orderBy: [{ status: "asc" }, { createdAt: "desc" }] });
};

export const addHistory = async (auth: AuthContext, patientId: string, input: HistoryInput) => {
  await getActivePatient(auth, patientId);
  return inTransaction(async (tx) => {
    const entry = await tx.patientMedicalHistory.create({ data: { ...input, patientId, recordedById: auth.userId } });
    await writeAudit(tx, auth, "history.added", "Patient", patientId, { type: input.type });
    return entry;
  });
};

// Marks an entry active or resolved. The text itself never changes.
export const setHistoryStatus = async (auth: AuthContext, patientId: string, entryId: string, status: HistoryStatus): Promise<void> => {
  await getActivePatient(auth, patientId);
  const changed = await prisma.patientMedicalHistory.updateMany({ where: { id: entryId, patientId }, data: { status } });
  if (!changed.count) throw notFound("History entry");
  await writeAudit(prisma, auth, "history.status_changed", "Patient", patientId, { entryId, status });
};
