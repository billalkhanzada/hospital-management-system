import { getJson, patchJson, postJson } from "@/lib/api";
import type { Vitals } from "@/features/encounters/types";
import type { LabCase } from "@/features/labs/service";
import type { PlannedExercise } from "./components/exercise-list";

export type ToothStatus = "EXISTING" | "PLANNED" | "DONE";
export type Records = {
  vaccinations: { id: string; vaccine: string; dose: string | null; givenOn: string; lotNumber: string | null; nextDueOn: string | null };
  teeth: { id: string; tooth: string; surface: string | null; finding: string; status: ToothStatus; note: string | null; createdAt: string };
  perio: { id: string; readings: Record<string, number[]>; note: string | null; createdAt: string };
  scores: { id: string; tool: string; score: string; measuredOn: string };
  "exercise-plans": { id: string; title: string; items: PlannedExercise[]; endedAt: string | null; createdAt: string };
  "lab-cases": LabCase;
  letters: { id: string; encounterId: string; type: "REFERRAL" | "CERTIFICATE" | "GENERAL"; recipient: string | null; body: string; restFrom: string | null; restTo: string | null; createdAt: string; doctor: { qualifications: string | null; licenseNumber: string | null; user: { firstName: string; lastName: string } } };
  "body-charts": { id: string; encounterId: string; marks: BodyMark[]; createdAt: string };
};
export type RecordKind = keyof Records;
export type BodyMark = { view: "front" | "back"; x: number; y: number; label: string };

export const LETTER_LABELS = { REFERRAL: "Referral letter", CERTIFICATE: "Medical certificate", GENERAL: "Letter" } as const;
export const TOOTH_LABELS: Record<ToothStatus, string> = { EXISTING: "Found", PLANNED: "Planned", DONE: "Done" };
export const SCORE_LABELS = { ODI: "Oswestry back score (0 to 100)", DASH: "DASH arm score (0 to 100)", NPRS: "Pain (0 to 10)" } as const;

export const fetchVitals = (patientId: string) => getJson<Vitals[]>(`/patients/${patientId}/vitals`);
export const fetchRecords = <K extends RecordKind>(patientId: string, kind: K) => getJson<Records[K][]>(`/patients/${patientId}/records/${kind}`);
export const addRecord = ({ patientId, kind, ...input }: { patientId: string; kind: RecordKind } & Record<string, unknown>) => postJson<{ id: string }>(`/patients/${patientId}/records/${kind}`, input);
export const setTooth = ({ patientId, id, status }: { patientId: string; id: string; status: ToothStatus }) => patchJson(`/patients/${patientId}/records/teeth/${id}`, { status });
export const endExercisePlan = ({ patientId, id }: { patientId: string; id: string }) => patchJson(`/patients/${patientId}/records/exercise-plans/${id}/end`);
