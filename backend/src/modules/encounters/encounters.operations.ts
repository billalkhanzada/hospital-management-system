import { can, type AuthContext } from "../../common/auth-context.js";
import { writeAudit } from "../../common/audit.js";
import { conflict, forbidden, notFound } from "../../common/errors.js";
import { toPage } from "../../common/pagination.js";
import { dateOnly, toUtc } from "../../common/time.js";
import { inTransaction, prisma } from "../../database/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { getAppointment } from "../appointments/appointments.operations.js";
import { getActiveDoctor } from "../appointments/availability.operations.js";
import { getActiveLocation } from "../locations/locations.operations.js";
import { checkVisit, visitChanged } from "../billing-checks/check-visit.js";
import { finishStepsOn } from "../tasks/workflow.operations.js";
import { getActivePatient } from "../patients/patients.operations.js";
import * as repository from "./encounters.repository.js";
import type { CreateEncounterInput, EncounterQuery, UpdateEncounterInput } from "./encounters.schemas.js";

const FOLLOW_UP_HOUR = 9 * 60;

export const listEncounters = async (auth: AuthContext, query: EncounterQuery) => {
  const { items, total } = await repository.findEncounters(prisma, auth, query);
  return toPage(items, total, query);
};

// Loads a visit and records who opened it.
export const getEncounter = async (auth: AuthContext, id: string) => {
  const encounter = await repository.findEncounter(prisma, auth, id);
  if (!encounter) throw notFound("Visit");
  await writeAudit(prisma, auth, "encounter.viewed", "Encounter", id);
  const { prescriptions, ...rest } = repository.withDoctorName(encounter);
  return { ...rest, prescriptions: can(auth, "prescriptions.view") ? prescriptions.map(repository.withDoctorName) : [], canSign: auth.doctorId === encounter.doctorId };
};

// Works out the patient, doctor and location on the server, not from the browser.
const resolveParticipants = async (auth: AuthContext, input: CreateEncounterInput) => {
  if (!input.appointmentId) return { patientId: input.patientId as string, doctorId: input.doctorId as string, locationId: input.locationId as string };
  const appointment = await getAppointment(auth, input.appointmentId);
  if (appointment.encounterId) throw conflict("This appointment already has a visit.");
  return { patientId: appointment.patient.id, doctorId: appointment.doctor.id, locationId: appointment.location.id };
};

// Starts a visit and moves its appointment to "in progress".
export const createEncounter = async (auth: AuthContext, input: CreateEncounterInput) => {
  const participants = await resolveParticipants(auth, input);
  await getActiveLocation(auth, participants.locationId);
  await getActivePatient(auth, participants.patientId);
  const doctor = await getActiveDoctor(auth, participants.doctorId);
  return inTransaction(async (tx) => {
    if (input.appointmentId) {
      const started = await tx.appointment.updateMany({ where: { id: input.appointmentId, status: { in: ["SCHEDULED", "CHECKED_IN", "IN_PROGRESS"] } }, data: { status: "IN_PROGRESS" } });
      if (!started.count) throw conflict("This appointment is closed, so a visit cannot start.");
    }
    const encounter = await tx.encounter.create({
      data: { ...participants, organizationId: auth.organizationId, appointmentId: input.appointmentId, specialty: doctor.specialty, chiefComplaint: input.chiefComplaint },
      select: { id: true },
    });
    if (input.appointmentId) await tx.task.updateMany({ where: { appointmentId: input.appointmentId, encounterId: null }, data: { encounterId: encounter.id } });
    await writeAudit(tx, auth, "encounter.created", "Encounter", encounter.id);
    return encounter;
  });
};

// Locks a visit row and confirms it can still be edited.
export const lockOpenEncounter = async (tx: Prisma.TransactionClient, auth: AuthContext, id: string) => {
  await tx.$queryRaw`SELECT id FROM encounters WHERE id = ${id} FOR UPDATE`;
  const encounter = await tx.encounter.findFirst({ where: { id, ...repository.encounterScope(auth) }, include: { location: { select: { timezone: true } }, doctor: { select: { userId: true } } } });
  if (!encounter) throw notFound("Visit");
  if (encounter.status === "SIGNED") throw conflict("This visit is signed. Add an addendum instead.");
  return encounter;
};

// Saves notes. The previous text is kept as a revision in the same transaction.
export const updateEncounter = (auth: AuthContext, id: string, input: UpdateEncounterInput): Promise<{ version: number }> =>
  inTransaction(async (tx) => {
    const current = await lockOpenEncounter(tx, auth, id);
    if (current.version !== input.version) throw conflict("Someone else edited these notes while you were working. Copy your text, refresh and try again.");
    const { chiefComplaint, symptoms, notes, followUpOn, version } = current;
    const snapshot = { chiefComplaint, symptoms, notes, followUpOn: followUpOn?.toISOString().slice(0, 10) ?? null };
    await tx.encounterRevision.create({ data: { encounterId: id, version, snapshot, editedById: auth.userId } });
    await tx.encounter.update({ where: { id }, data: { ...input, followUpOn: dateOnly(input.followUpOn), version: version + 1 } });
    await writeAudit(tx, auth, "encounter.updated", "Encounter", id, { version: version + 1 });
    return { version: version + 1 };
  });

export const assertVisible = async (auth: AuthContext, id: string): Promise<void> => {
  if (!(await prisma.encounter.count({ where: { id, ...repository.encounterScope(auth) } }))) throw notFound("Visit");
};

export const listRevisions = async (auth: AuthContext, id: string) => {
  await assertVisible(auth, id);
  return prisma.encounterRevision.findMany({ where: { encounterId: id }, orderBy: { version: "desc" }, take: 100 });
};

// Signs and locks a visit, completes its appointment and plans the follow-up.
export const signEncounter = (auth: AuthContext, id: string): Promise<void> =>
  inTransaction(async (tx) => {
    const encounter = await lockOpenEncounter(tx, auth, id);
    if (auth.doctorId !== encounter.doctorId) throw forbidden("Only the doctor who saw the patient can sign this visit.");
    if (!encounter.notes?.trim()) throw conflict("Add consultation notes before signing.");
    const now = new Date();
    await tx.encounter.update({ where: { id }, data: { status: "SIGNED", signedAt: now, signedById: auth.userId } });
    if (encounter.appointmentId) await tx.appointment.updateMany({ where: { id: encounter.appointmentId, status: "IN_PROGRESS" }, data: { status: "COMPLETED", completedAt: now } });
    if (encounter.followUpOn) {
      await tx.task.create({
        data: {
          organizationId: auth.organizationId, locationId: encounter.locationId, patientId: encounter.patientId, type: "FOLLOW_UP", title: "Patient follow-up",
          dueAt: toUtc(encounter.followUpOn.toISOString().slice(0, 10), FOLLOW_UP_HOUR, encounter.location.timezone), assignedToId: encounter.doctor.userId, createdById: auth.userId,
        },
      });
    }
    await writeAudit(tx, auth, "encounter.signed", "Encounter", id);
    if (encounter.appointmentId) await finishStepsOn(tx, auth, encounter.appointmentId, "NOTE_SIGNED");
    if (!auth.modulesOff.includes("billingCheck")) await checkVisit(tx, auth, id, true);
  });

// Adds a dated note to a signed visit without touching the original.
export const addAddendum = async (auth: AuthContext, id: string, text: string) => {
  const encounter = await prisma.encounter.findFirst({ where: { id, ...repository.encounterScope(auth) }, select: { status: true } });
  if (!encounter) throw notFound("Visit");
  if (encounter.status !== "SIGNED") throw conflict("Edit the notes directly while the visit is open.");
  const addendum = await prisma.encounterAddendum.create({ data: { encounterId: id, text, authorId: auth.userId, authorName: auth.userName }, select: { id: true } });
  await writeAudit(prisma, auth, "encounter.addendum_added", "Encounter", id);
  await inTransaction((tx) => visitChanged(tx, auth, id));
  return addendum;
};
