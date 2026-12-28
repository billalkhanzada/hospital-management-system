import { deleteJson, getJson, putJson } from "@/lib/api";

export const PROVIDER_LABELS = { FHIR_R4: "FHIR R4 server", HL7_V2: "HL7 v2 gateway", CUSTOM_API: "Custom API" } as const;
export type Integration = { id: string; provider: keyof typeof PROVIDER_LABELS; displayName: string; baseUrl: string | null; notes: string | null };

export const fetchIntegrations = () => getJson<Integration[]>("/integrations");
export const saveIntegration = (input: object) => putJson<{ id: string }>("/integrations", input);
export const deleteIntegration = (id: string) => deleteJson(`/integrations/${id}`);
