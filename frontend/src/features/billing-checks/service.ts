import { AxiosError } from "axios";
import type { Tone } from "@/components/ui/badge";
import { api, getJson, postJson, putJson } from "@/lib/api";
import type { Named, Page, PatientRef, Person } from "@/types/api";

export type CheckStatus = "NEEDS_FIX" | "READY" | "ON_HOLD" | "EXPORTED";
export type Issue = { key: string; text: string };
type Visit = { id: string; startedAt: string; status: "OPEN" | "SIGNED"; patient: PatientRef; location: Named & { timezone: string }; doctor: Person & { licenseNumber: string | null }; visitType: Named | null };
export type Check = { encounterId: string; payer: "INSURANCE" | "SELF_PAY"; status: CheckStatus; issues: Issue[]; holdReason: string | null; exportCount: number; exportedAt: string | null; changedAfterExport: boolean; visit: Visit };
export type ProcedureCode = { code: string; name: string; units: number };
export type CheckDetail = Check & {
  authorization: { id: string; number: string | null; service: string } | null; diagnoses: { id: string; code: string | null; description: string; type: string }[]; procedures: (ProcedureCode & { id: string })[];
  tasks: { id: string; issueKey: string; assignedTo: { firstName: string; lastName: string } | null; role: { name: string } | null }[]; policies: { id: string; policyNumber: string; expiresOn: string | null; insurer: { name: string } }[];
};
export type CodesInput = { diagnoses: { id?: string; code: string; description: string }[]; procedures: ProcedureCode[] };
export type ExportEntry = { id: string; createdByName: string; visitCount: number; repeatCount: number; createdAt: string };

export const CHECK_LABELS: Record<CheckStatus, string> = { NEEDS_FIX: "Needs fixing", READY: "Ready", ON_HOLD: "On hold", EXPORTED: "Exported" };
export const CHECK_TONES: Record<CheckStatus, Tone> = { NEEDS_FIX: "bad", READY: "good", ON_HOLD: "warn", EXPORTED: "neutral" };
export const PAYER_LABELS = { INSURANCE: "Insurance", SELF_PAY: "Self-pay" } as const;

export const fetchChecks = (params: object, signal?: AbortSignal) => getJson<Page<Check> & { counts: Record<CheckStatus, number> }>("/billing-checks", params, signal);
export const fetchCheck = (id: string) => getJson<CheckDetail>(`/billing-checks/${id}`);
export const fetchExports = () => getJson<ExportEntry[]>("/billing-checks/exports");
export const saveBillingCodes = ({ id, ...input }: CodesInput & { id: string }) => putJson(`/billing-checks/${id}/codes`, input);
export const saveVisitCodes = ({ id, ...input }: CodesInput & { id: string }) => putJson(`/encounters/${id}/codes`, input);
export const setPayer = ({ id, payer }: { id: string; payer: string }) => putJson(`/billing-checks/${id}/payer`, { payer });
export const holdVisit = ({ id, reason }: { id: string; reason: string }) => postJson(`/billing-checks/${id}/hold`, { reason });
export const releaseVisit = (id: string) => postJson(`/billing-checks/${id}/release`);
export const sendFixes = (id: string) => postJson<{ sent: number }>(`/billing-checks/${id}/send-fixes`);

// Downloads the file for billing. The server refuses visits that are not ready.
export const exportVisits = async (input: { encounterIds: string[]; allowRepeat: boolean }): Promise<void> => {
  const { data } = await api.post<string>("/billing-checks/export", input, { timeout: 60_000 });
  const url = URL.createObjectURL(new Blob([data], { type: "text/csv;charset=utf-8" }));
  Object.assign(document.createElement("a"), { href: url, download: "visits-for-billing.csv" }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
};

export const isRepeatWarning = (error: unknown): boolean => error instanceof AxiosError && (error.response?.data as { code?: string } | undefined)?.code === "ALREADY_EXPORTED";
