"use client";
import { useText } from "@/i18n/use-text";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { AppForm } from "@/components/forms/app-form";
import { FormActions, SelectField, TextareaField, TextField } from "@/components/forms/fields";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Panel } from "@/components/ui/panel";
import { EmptyState, QueryView } from "@/components/ui/states";
import { toOptions } from "@/constants/labels";
import { KEYS } from "@/constants/query-keys";
import { usePermissions } from "@/features/auth/hooks";
import { useSave } from "@/hooks/use-save";
import { formatDay } from "@/utils/format";
import { historySchema } from "../schema";
import { addHistory, fetchHistory, setHistoryStatus } from "../service";
import { HISTORY_LABELS, type HistoryEntry } from "../types";

export const useMedicalHistory = (patientId: string, enabled: boolean) =>
  useQuery({ queryKey: [KEYS.patients, patientId, "history"], queryFn: () => fetchHistory(patientId), enabled });

// Lists active allergies where nobody can miss them.
export function AllergyNotice({ patientId }: { patientId: string }) {
  const { say } = useText();
  const { can } = usePermissions();
  const { data } = useMedicalHistory(patientId, can("encounters.view"));
  const allergies = data?.filter((entry) => entry.type === "ALLERGY" && entry.status === "ACTIVE") ?? [];
  if (!allergies.length) return null;
  return <p role="note" className="mb-5 rounded-control bg-bad-tint px-4 py-2.5 text-bad"><strong>{say("Allergies:")}</strong> {allergies.map((entry) => entry.title).join(", ")}</p>;
}

export function PatientHistory({ patientId, isArchived }: { patientId: string; isArchived: boolean }) {
  const { say } = useText();
  const { can } = usePermissions();
  const canEdit = can("encounters.update") && !isArchived;
  const [isAdding, setIsAdding] = useState(false);
  const query = useMedicalHistory(patientId, true);
  const setStatus = useSave({ save: setHistoryStatus, refresh: [KEYS.patients], success: "History updated" });
  const add = useSave({ save: addHistory, refresh: [KEYS.patients], success: "History entry added", showError: false });
  const toggle = (entry: HistoryEntry): void => setStatus.mutate({ patientId, id: entry.id, status: entry.status === "ACTIVE" ? "RESOLVED" : "ACTIVE" });
  return (
    <Panel title="Medical history" flush actions={canEdit && <Button size="sm" variant="secondary" onClick={() => setIsAdding(true)}>Add entry</Button>}>
      <QueryView query={query} isEmpty={(data) => !data.length} empty={<EmptyState title="No medical history recorded">Add allergies, conditions and past surgery.</EmptyState>}>
        {(data) => (
          <ul className="divide-y divide-line">
            {data.map((entry) => (
              <li key={entry.id} className="flex flex-wrap items-start justify-between gap-3 px-4 py-3.5 sm:px-5">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2"><span className="font-semibold">{entry.title}</span><Badge tone={entry.type === "ALLERGY" && entry.status === "ACTIVE" ? "bad" : "neutral"}>{HISTORY_LABELS[entry.type as keyof typeof HISTORY_LABELS]}</Badge>{entry.status === "RESOLVED" && <Badge tone="good">Resolved</Badge>}</p>
                  {entry.detail && <p className="mt-1 whitespace-pre-line text-ink-soft">{entry.detail}</p>}
                  <p className="mt-0.5 text-sm text-ink-faint">{say("Added")}{" "}{formatDay(entry.createdAt)}</p>
                </div>
                {canEdit && <Button size="sm" variant="quiet" disabled={setStatus.isPending} onClick={() => toggle(entry)}>{entry.status === "ACTIVE" ? "Mark resolved" : "Mark active"}</Button>}
              </li>
            ))}
          </ul>
        )}
      </QueryView>
      {isAdding && (
        <Modal title="Add to medical history" onClose={() => setIsAdding(false)}>
          <AppForm initialValues={{ type: "CONDITION", title: "", detail: "" }} schema={historySchema} onSubmit={async (values) => { await add.mutateAsync({ patientId, ...values }); setIsAdding(false); }}>
            {(form) => (
              <>
                <SelectField name="type" label="Type" required options={toOptions(HISTORY_LABELS)} /><TextField name="title" label="Title" required placeholder="Penicillin" /><TextareaField name="detail" label="Detail" />
                <FormActions><Button variant="secondary" onClick={() => setIsAdding(false)}>Go back</Button><Button type="submit" isLoading={form.isSubmitting}>Add entry</Button></FormActions>
              </>
            )}
          </AppForm>
        </Modal>
      )}
    </Panel>
  );
}
