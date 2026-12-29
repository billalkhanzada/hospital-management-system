import type { Tone } from "@/components/ui/badge";
import { getJson, patchJson, postJson } from "@/lib/api";
import type { Page } from "@/types/api";

export type ClinicStatus = "ACTIVE" | "SUSPENDED";
export type Clinic = { id: string; name: string; slug: string; status: ClinicStatus; createdAt: string; _count: { users: number; locations: number; patients: number } };

export const CLINIC_LABELS: Record<ClinicStatus, string> = { ACTIVE: "Active", SUSPENDED: "Paused" };
export const CLINIC_TONES: Record<ClinicStatus, Tone> = { ACTIVE: "good", SUSPENDED: "bad" };

export const fetchClinics = (params: object, signal?: AbortSignal) => getJson<Page<Clinic>>("/platform/clinics", params, signal);
export const addClinic = (input: { clinicName: string; firstName: string; lastName: string; email: string; timezone: string }) => postJson("/platform/clinics", input);
export const setClinicStatus = ({ id, status }: { id: string; status: ClinicStatus }) => patchJson(`/platform/clinics/${id}`, { status });
