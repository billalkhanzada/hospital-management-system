import type { Tone } from "@/components/ui/badge";
import { getJson, postJson, putJson } from "@/lib/api";
import type { Named, Page, PatientRef } from "@/types/api";

export type AuthorizationStatus = "DRAFT" | "SUBMITTED" | "APPROVED" | "DENIED";
export type Authorization = {
  id: string; locationId: string; patientId: string; insurerId: string | null; service: string; number: string | null; status: AuthorizationStatus; visitsApproved: number | null; hoursApproved: string | null; startsOn: string | null; endsOn: string | null; letter: string | null; gaps: string | null; isAiDraft: boolean;
  patient: PatientRef; insurer: Named | null; location: Named; visitsUsed: number; visitsLeft: number | null; hoursUsed: string; hoursLeft: string | null; warning: string | null;
};
export type AuthorizationInput = Record<"patientId" | "locationId" | "insurerId" | "service" | "status" | "number" | "visitsApproved" | "hoursApproved" | "startsOn" | "endsOn" | "letter", string>;

export const AUTHORIZATION_LABELS: Record<AuthorizationStatus, string> = { DRAFT: "Draft", SUBMITTED: "Sent to the insurer", APPROVED: "Approved", DENIED: "Denied" };
export const AUTHORIZATION_TONES: Record<AuthorizationStatus, Tone> = { DRAFT: "neutral", SUBMITTED: "brand", APPROVED: "good", DENIED: "bad" };

export const fetchAuthorizations = (params: object, signal?: AbortSignal) => getJson<Page<Authorization>>("/authorizations", params, signal);
export const saveAuthorization = ({ id, ...input }: AuthorizationInput & { id?: string }): Promise<{ id: string }> => (id ? putJson(`/authorizations/${id}`, input) : postJson("/authorizations", input));
export const fetchGaps = (id: string) => getJson<string[]>(`/authorizations/${id}/gaps`);
export const draftRequest = ({ id, documentIds }: { id: string; documentIds: string[] }) => postJson<{ letter: string; gaps: string }>(`/authorizations/${id}/ai-draft`, { documentIds });
