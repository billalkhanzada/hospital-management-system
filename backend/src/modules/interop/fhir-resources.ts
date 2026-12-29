import type { Prisma } from "../../generated/prisma/client.js";

export type Resource = { resourceType: string; id?: string } & Record<string, unknown>;
export const subject = (patientId: string) => ({ reference: `Patient/${patientId}` });

export const toPatientResource = (row: Prisma.PatientModel): Resource => ({
  resourceType: "Patient", id: row.id, active: !row.archivedAt, identifier: [{ system: "urn:clinic:patient-number", value: row.patientNumber }, ...(row.externalId ? [{ system: "urn:clinic:external-id", value: row.externalId }] : [])], name: [{ family: row.lastName, given: [row.firstName] }],
  gender: { FEMALE: "female", MALE: "male", OTHER: "other", UNDISCLOSED: "unknown" }[row.gender], birthDate: row.dateOfBirth.toISOString().slice(0, 10), telecom: [{ system: "phone", value: row.phone }, ...(row.email ? [{ system: "email", value: row.email }] : [])],
});

const APPOINTMENT_STATUS = { SCHEDULED: "booked", CHECKED_IN: "checked-in", IN_PROGRESS: "arrived", COMPLETED: "fulfilled", CANCELLED: "cancelled", NO_SHOW: "noshow" } as const;
export const toAppointmentResource = (row: Prisma.AppointmentModel): Resource => ({
  resourceType: "Appointment", id: row.id, status: APPOINTMENT_STATUS[row.status], start: row.startsAt.toISOString(), end: row.endsAt.toISOString(), participant: [{ actor: subject(row.patientId), status: "accepted" }],
});

type SignedVisit = Prisma.EncounterModel & { diagnoses: { code: string | null; description: string }[] };
export const toEncounterResource = (row: SignedVisit): Resource => ({
  resourceType: "Encounter", id: row.id, status: "finished", class: { system: "http://terminology.hl7.org/CodeSystem/v3-ActCode", code: "AMB" }, subject: subject(row.patientId), period: { start: row.startedAt.toISOString(), ...(row.signedAt && { end: row.signedAt.toISOString() }) },
  reasonCode: row.diagnoses.map((item) => ({ text: item.description, ...(item.code && { coding: [{ system: "http://hl7.org/fhir/sid/icd-10", code: item.code }] }) })),
});
