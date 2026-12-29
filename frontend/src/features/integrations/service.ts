import { deleteJson, getJson, postJson, putJson } from "@/lib/api";

export const PROVIDER_LABELS = { FHIR_R4: "FHIR R4 server", HL7_V2: "HL7 v2 gateway", CUSTOM_API: "Custom API" } as const;
export type Integration = { id: string; provider: keyof typeof PROVIDER_LABELS; displayName: string; baseUrl: string | null; notes: string | null };

export const fetchIntegrations = () => getJson<Integration[]>("/integrations");
export const saveIntegration = (input: object) => putJson<{ id: string }>("/integrations", input);
export const deleteIntegration = (id: string) => deleteJson(`/integrations/${id}`);

export type ApiKey = { id: string; name: string; prefix: string; lastUsedAt: string | null; createdAt: string };
export const fetchApiKeys = () => getJson<ApiKey[]>("/api-keys");
export const createApiKey = (input: { name: string }) => postJson<{ key: string }>("/api-keys", input);
export const deleteApiKey = (id: string) => deleteJson(`/api-keys/${id}`);
