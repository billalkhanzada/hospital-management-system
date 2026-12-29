import { getJson, putJson } from "@/lib/api";
import type { Named } from "@/types/api";

export type Policy = { id: string; insurerId: string; policyNumber: string; coveragePercent: string; expiresOn: string | null; insurer: Named };

export const fetchPolicies = (patientId: string) => getJson<Policy[]>(`/patients/${patientId}/policies`);
export const savePolicy = ({ patientId, ...input }: { patientId: string } & Record<string, unknown>) => putJson(`/patients/${patientId}/policies`, input);
