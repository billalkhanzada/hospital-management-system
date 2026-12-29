import { deleteJson, getJson, postJson, putJson } from "@/lib/api";
import type { Page } from "@/types/api";

export const PROVIDER_LABELS = { FHIR_R4: "FHIR R4 server", HL7_V2: "HL7 v2 gateway", CUSTOM_API: "Custom API" } as const;
export type Integration = { id: string; provider: keyof typeof PROVIDER_LABELS; displayName: string; baseUrl: string | null; notes: string | null; isActive: boolean; hasSecret: boolean; waiting: number; sent: number; failed: number };
export type SyncItem = { id: string; resourceType: string; resourceId: string; status: keyof typeof SYNC_LABELS; attempts: number; error: string | null; sentAt: string | null; updatedAt: string };

export const SYNC_LABELS = { WAITING: "Waiting", SENT: "Sent", FAILED: "Failed" } as const;
export const SYNC_TONES = { WAITING: "warn", SENT: "good", FAILED: "bad" } as const;
export const RECORD_LABELS: Record<string, string> = { Patient: "Patient", Appointment: "Appointment", Encounter: "Visit" };

export const runSync = (id: string) => postJson(`/integrations/${id}/run`);
export const retrySync = (id: string) => postJson(`/integrations/${id}/retry`);
export const fetchSyncItems = (params: object) => getJson<Page<SyncItem>>("/sync-items", params);

export const fetchIntegrations = () => getJson<Integration[]>("/integrations");
export const saveIntegration = (input: object) => putJson<{ id: string }>("/integrations", input);
export const deleteIntegration = (id: string) => deleteJson(`/integrations/${id}`);

export type ApiKey = { id: string; name: string; prefix: string; lastUsedAt: string | null; createdAt: string };
export const fetchApiKeys = () => getJson<ApiKey[]>("/api-keys");
export const createApiKey = (input: { name: string }) => postJson<{ key: string }>("/api-keys", input);
export const deleteApiKey = (id: string) => deleteJson(`/api-keys/${id}`);
