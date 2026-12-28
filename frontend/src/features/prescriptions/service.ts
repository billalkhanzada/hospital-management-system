import { getJson, postJson } from "@/lib/api";
import type { Page, PatientRef, Person } from "@/types/api";

export type Prescription = {
  id: string; encounterId: string; status: "ACTIVE" | "CANCELLED"; notes: string | null; cancelReason: string | null; createdAt: string; doctor: Person & { qualifications?: string | null; licenseNumber?: string | null }; patient: PatientRef;
  items: { id: string; medicine: string; dosage: string; frequency: string; durationDays: number; instructions: string | null }[];
};

export const fetchPrescriptions = (params: object, signal?: AbortSignal) => getJson<Page<Prescription>>("/prescriptions", params, signal);
export const cancelPrescription = ({ id, reason }: { id: string; reason: string }) => postJson(`/prescriptions/${id}/cancel`, { reason });
