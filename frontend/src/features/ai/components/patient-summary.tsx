"use client";
import { Button } from "@/components/ui/button";
import { Facts, Panel } from "@/components/ui/panel";
import { usePermissions } from "@/features/auth/hooks";
import { summarizePatient } from "@/features/patients/service";
import { useSave } from "@/hooks/use-save";
import { useText } from "@/i18n/use-text";
import { useClinicalAi } from "../service";

// A short AI summary of the record. It is made on request and never saved.
export function PatientSummary({ patientId }: { patientId: string }) {
  const { say } = useText();
  const { can } = usePermissions();
  const isOn = useClinicalAi();
  const summary = useSave({ save: summarizePatient, refresh: [] });
  if (!isOn || !(["encounters.view", "prescriptions.view", "labs.view"] as const).every(can)) return null;
  return (
    <Panel title="Summary by AI" className="lg:col-span-2" actions={<Button size="sm" variant="secondary" isLoading={summary.isPending} onClick={() => summary.mutate(patientId)}>{summary.data ? "Write again" : "Write summary"}</Button>}>
      {summary.data ? <Facts className="sm:grid-cols-1" items={[["Overview", summary.data.overview], ["Recent visits", summary.data.recent], ["Look at", summary.data.attention]]} /> : <p className="text-ink-soft">{say("A short overview of history, visits, medicines and results.")}</p>}
      <p className="mt-4 text-sm text-ink-soft">{say("AI can be wrong. Check the record before you decide anything.")}</p>
    </Panel>
  );
}
