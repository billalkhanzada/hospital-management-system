"use client";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import * as Yup from "yup";
import { AppForm } from "@/components/forms/app-form";
import { FormActions, SelectField, TextareaField, TextField } from "@/components/forms/fields";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Modal } from "@/components/ui/modal";
import { PageHeader, Panel } from "@/components/ui/panel";
import { EmptyState, QueryView } from "@/components/ui/states";
import { toOptions } from "@/constants/labels";
import { KEYS } from "@/constants/query-keys";
import { useSave } from "@/hooks/use-save";
import { useText } from "@/i18n/use-text";
import { chosen, optional, required } from "@/utils/validation";
import { ApiKeysPanel } from "./api-keys-panel";
import { ConnectionsPanel } from "./connections-panel";
import { deleteIntegration, fetchIntegrations, PROVIDER_LABELS, saveIntegration, type Integration } from "../service";

const integrationSchema = Yup.object({ provider: chosen("Type"), displayName: required("Name", 120), notes: optional("Notes", 500), baseUrl: Yup.string().trim().url("Enter a full address starting with https://").matches(/^https:/, { message: "Use an https:// address", excludeEmptyString: true }) });

export function IntegrationsScreen() {
  const { say } = useText();
  const [editing, setEditing] = useState<Integration | "new" | null>(null);
  const [removing, setRemoving] = useState<Integration | null>(null);
  const query = useQuery({ queryKey: [KEYS.integrations], queryFn: fetchIntegrations });
  const save = useSave({ save: saveIntegration, refresh: [KEYS.integrations], success: "Integration details saved", showError: false });
  const remove = useSave({ save: deleteIntegration, refresh: [KEYS.integrations], success: "Integration removed" });
  const current = editing === "new" ? undefined : (editing ?? undefined);
  return (
    <>
      <PageHeader title="Integrations" />
      <ConnectionsPanel /><ApiKeysPanel />
      <Panel title="Other systems" flush actions={<Button size="sm" variant="secondary" onClick={() => setEditing("new")}>Add details</Button>}>
        <p className="border-b border-line px-4 py-3 text-sm text-ink-soft sm:px-5">{say("These are notes for your developer. Nothing is sent to these systems.")}</p>
        <QueryView query={query} isEmpty={(data) => !data.length} empty={<EmptyState title="No systems added">Add the details your developer needs to build a connection.</EmptyState>}>
          {(data) => (
            <ul className="divide-y divide-line">
              {data.map((item) => (
                <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-5">
                  <div className="min-w-0"><p className="flex flex-wrap items-center gap-2 font-semibold">{item.displayName} <Badge>Not connected</Badge></p><p className="text-sm break-all text-ink-soft">{PROVIDER_LABELS[item.provider]}{item.baseUrl && `, ${item.baseUrl}`}</p></div>
                  <div className="flex gap-2"><Button size="sm" variant="secondary" onClick={() => setEditing(item)}>Edit</Button><Button size="sm" variant="quiet" onClick={() => setRemoving(item)}>Remove</Button></div>
                </li>
              ))}
            </ul>
          )}
        </QueryView>
      </Panel>
      {editing && (
        <Modal title={current ? "Edit details" : "Add system details"} onClose={() => setEditing(null)}>
          <AppForm initialValues={{ provider: (current?.provider ?? "FHIR_R4") as string, displayName: current?.displayName ?? "", baseUrl: current?.baseUrl ?? "", notes: current?.notes ?? "" }} schema={integrationSchema} onSubmit={async (values) => { await save.mutateAsync(values); setEditing(null); }}>
            {(form) => (
              <>
                <SelectField name="provider" label="Type" required disabled={Boolean(current)} options={toOptions(PROVIDER_LABELS)} hint="One entry per type" /><TextField name="displayName" label="Name" required /><TextField name="baseUrl" label="Address" type="url" placeholder="https://" /><TextareaField name="notes" label="Notes" hint="Do not enter passwords or keys" />
                <FormActions><Button variant="secondary" onClick={() => setEditing(null)}>Go back</Button><Button type="submit" isLoading={form.isSubmitting}>Save details</Button></FormActions>
              </>
            )}
          </AppForm>
        </Modal>
      )}
      {removing && <ConfirmDialog title={`Remove ${removing.displayName}?`} confirmLabel="Remove details" isDanger isLoading={remove.isPending} onClose={() => setRemoving(null)} onConfirm={() => remove.mutate(removing.id, { onSuccess: () => setRemoving(null) })}>Only the saved details are removed.</ConfirmDialog>}
    </>
  );
}
