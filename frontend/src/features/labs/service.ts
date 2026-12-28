import { getJson, patchJson, postJson, putJson } from "@/lib/api";
import type { Tone } from "@/components/ui/badge";
import type { Named, Page, PatientRef } from "@/types/api";
import type { ResultItem } from "./components/result-table";

export type LabStatus = "ORDERED" | "COLLECTED" | "COMPLETED" | "CANCELLED";
export type LabOrder = { id: string; orderNumber: string; status: LabStatus; notes: string | null; reviewedAt: string | null; createdAt: string; patient: PatientRef & { dateOfBirth: string }; location: Named & { timezone: string }; items: ResultItem[] };
export type LabCaseStatus = "SENT" | "RECEIVED" | "FITTED" | "CANCELLED";
export type LabCase = { id: string; labName: string; item: string; teeth: string | null; shade: string | null; sentOn: string; dueOn: string | null; status: LabCaseStatus; notes: string | null; patient?: PatientRef; location?: Named };

export const LAB_LABELS: Record<LabStatus, string> = { ORDERED: "Ordered", COLLECTED: "Sample taken", COMPLETED: "Results ready", CANCELLED: "Cancelled" };
export const LAB_TONES: Record<LabStatus, Tone> = { ORDERED: "warn", COLLECTED: "brand", COMPLETED: "good", CANCELLED: "neutral" };
export const CASE_LABELS: Record<LabCaseStatus, string> = { SENT: "At the lab", RECEIVED: "Received", FITTED: "Fitted", CANCELLED: "Cancelled" };
export const CASE_TONES: Record<LabCaseStatus, Tone> = { SENT: "warn", RECEIVED: "brand", FITTED: "good", CANCELLED: "neutral" };

export const fetchLabOrders = (params: object, signal?: AbortSignal) => getJson<Page<LabOrder>>("/lab-orders", params, signal);
export const fetchLabOrder = (id: string) => getJson<LabOrder>(`/lab-orders/${id}`);
export const createLabOrder = (input: { patientId: string; locationId: string; encounterId?: string; testIds: string[]; notes: string }) => postJson<{ id: string; orderNumber: string }>("/lab-orders", input);
export const saveResults = ({ id, results }: { id: string; results: { itemId: string; value: string }[] }) => putJson(`/lab-orders/${id}/results`, { results });
export const reviewLabOrder = (id: string) => postJson(`/lab-orders/${id}/review`);
export const setLabStatus = ({ id, status }: { id: string; status: "COLLECTED" | "CANCELLED" }) => patchJson(`/lab-orders/${id}/status`, { status });
export const fetchLabCases = (params: object) => getJson<LabCase[]>("/lab-cases", params);
export const setCaseStatus = ({ id, status }: { id: string; status: LabCaseStatus }) => patchJson(`/lab-cases/${id}`, { status });
