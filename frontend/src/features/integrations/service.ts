import { deleteJson, getJson, postJson, putJson } from "@/lib/api";

export const PROVIDER_LABELS = { FHIR_R4: "FHIR R4 server", HL7_V2: "HL7 v2 gateway", CUSTOM_API: "Custom API" } as const;
export type Integration = { id: string; provider: keyof typeof PROVIDER_LABELS; displayName: string; baseUrl: string | null; notes: string | null };

export const fetchIntegrations = () => getJson<Integration[]>("/integrations");
export const saveIntegration = (input: object) => putJson<{ id: string }>("/integrations", input);
export const deleteIntegration = (id: string) => deleteJson(`/integrations/${id}`);

export type ConnectionKind = "TWILIO" | "STRIPE";
export type ApiKey = { id: string; name: string; prefix: string; lastUsedAt: string | null; createdAt: string };
export const fetchConnections = () => getJson<{ kind: ConnectionKind; hint: string; updatedAt: string }[]>("/connections");
export const fetchAddresses = () => getJson<Record<ConnectionKind, { label: string; url: string }[]>>("/connections/addresses");
export const saveConnection = ({ kind, ...input }: { kind: ConnectionKind } & Record<string, unknown>) => putJson(`/connections/${kind}`, input);
export const testConnection = (kind: ConnectionKind) => postJson(`/connections/${kind}/test`);
export const removeConnection = (kind: ConnectionKind) => deleteJson(`/connections/${kind}`);
export const fetchApiKeys = () => getJson<ApiKey[]>("/api-keys");
export const createApiKey = (input: { name: string }) => postJson<{ key: string }>("/api-keys", input);
export const deleteApiKey = (id: string) => deleteJson(`/api-keys/${id}`);
