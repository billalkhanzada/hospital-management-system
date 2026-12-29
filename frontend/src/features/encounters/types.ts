import type { Named, PatientRef, Person, Specialty } from "@/types/api";
import type { SpecialtyForm } from "@/features/specialty-forms/service";
import type { Prescription } from "@/features/prescriptions/service";

export type EncounterRow = {
  id: string; status: "OPEN" | "SIGNED"; specialty: Specialty; chiefComplaint: string; startedAt: string; signedAt: string | null;
  patient: PatientRef & { dateOfBirth: string; gender: string }; doctor: Person; location: Named & { timezone: string };
};
export type Vitals = { id: string; recordedAt: string; systolic: number | null; diastolic: number | null; heartRate: number | null; respiratoryRate: number | null; temperatureC: string | null; oxygenSaturation: number | null; weightKg: string | null; heightCm: string | null };
export type Encounter = EncounterRow & {
  locationId: string; appointmentId: string | null; symptoms: string | null; notes: string | null; followUpOn: string | null; version: number; canSign: boolean; _count: { revisions: number };
  vitals: Vitals[];
  diagnoses: { id: string; code: string | null; description: string; type: string; createdAt: string }[];
  procedures: { id: string; code: string; name: string; units: number }[];
  treatmentPlans: { id: string; title: string; detail: string; sessionsPlanned: number | null; createdAt: string }[];
  prescriptions: Omit<Prescription, "patient">[];
  addenda: { id: string; text: string; authorName: string; createdAt: string }[];
  submissions: { id: string; createdAt: string; answers: Record<string, unknown>; form: Pick<SpecialtyForm, "id" | "key" | "name" | "version" | "fields"> }[];
};
export type Revision = { id: string; version: number; createdAt: string; snapshot: { chiefComplaint: string; symptoms: string | null; notes: string | null; followUpOn: string | null } };
