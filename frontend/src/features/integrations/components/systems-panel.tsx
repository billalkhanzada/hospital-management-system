"use client";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import * as Yup from "yup";
import { CheckboxField, SelectField, TextareaField, TextField } from "@/components/forms/fields";
import { FormDialog } from "@/components/forms/form-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Panel } from "@/components/ui/panel";
import { EmptyState, QueryView } from "@/components/ui/states";
import { toOptions } from "@/constants/labels";
import { KEYS } from "@/constants/query-keys";
import { useSave } from "@/hooks/use-save";
import { useText } from "@/i18n/use-text";
import { chosen, optional, required } from "@/utils/validation";
import { deleteIntegration, fetchIntegrations, PROVIDER_LABELS, retrySync, runSync, saveIntegration, type Integration } from "../service";
import { SyncQueue } from "./sync-queue";

const schema = Yup.object({
  provider: chosen("Type"), displayName: required("Name", 120), notes: optional("Notes", 500), secret: optional("Access key", 300),
  baseUrl: Yup.string().trim().matches(/^https?:\/\/[^\s/]+/, { message: "Enter a full address starting with https://", excludeEmptyString: true }).when("isActive", { is: true, then: (address) => address.required("Address is required") }),
});

// Other systems that receive changed records from this clinic.
export function SystemsPanel() {
  const { say } = useText();
  const [editing, setEditing] = useState<Integration | "new" | null>(null);
  const [removing, setRemoving] = useState<Integration | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const query = useQuery({ queryKey: [KEYS.integrations], queryFn: fetchIntegrations });
  const remove = useSave({ save: deleteIntegration, refresh: [KEYS.integrations], success: "Integration removed" });
  const run = useSave({ save: runSync, refresh: [KEYS.integrations], success: "Changed records were checked" });
  const retry = useSave({ save: retrySync, refresh: [KEYS.integrations], success: "Failed records were tried again" });
  const isBusy = run.isPending || retry.isPending;
  const opened = query.data?.find((item) => item.id === openId);
  return (
    <Panel title="Other systems" flush actions={<Button size="sm" variant="secondary" onClick={() => setEditing("new")}>Add a system</Button>}>
      <p className="border-b border-line px-4 py-3 text-sm text-ink-soft sm:px-5">{say("Changed patients, appointments and signed visits are sent as FHIR R4 while a system is on. Restricted records are never sent.")}</p>
      <QueryView query={query} isEmpty={(data) => !data.length} empty={<EmptyState title="No systems added">Add the address of an EHR or billing system that accepts FHIR R4.</EmptyState>}>
        {(data) => (
          <ul className="divide-y divide-line">
            {data.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-5">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 font-semibold">{item.displayName} <Badge tone={item.isActive ? "good" : "neutral"}>{item.isActive ? "Sending" : "Off"}</Badge>{item.failed > 0 && <Badge tone="bad">{`${item.failed} failed`}</Badge>}</p>
                  <p className="text-sm break-all text-ink-soft">{PROVIDER_LABELS[item.provider]}{item.baseUrl && `, ${item.baseUrl}`}</p>
                  {item.isActive && <p className="text-sm text-ink-soft">{say("Sent:")} {item.sent}, {say("waiting:")} {item.waiting}</p>}
                </div>
                <div className="flex flex-wrap gap-2">
                  {item.isActive && <Button size="sm" variant="secondary" disabled={isBusy} onClick={() => run.mutate(item.id)}>Send now</Button>}
                  {item.isActive && (item.failed > 0 || item.waiting > 0) && <Button size="sm" variant="secondary" disabled={isBusy} onClick={() => retry.mutate(item.id)}>Try failed again</Button>}
                  <Button size="sm" variant="secondary" onClick={() => setOpenId(item.id)}>Records</Button>
                  <Button size="sm" variant="secondary" aria-label={`Edit ${item.displayName}`} onClick={() => setEditing(item)}>Edit</Button><Button size="sm" variant="quiet" aria-label={`Remove ${item.displayName}`} onClick={() => setRemoving(item)}>Remove</Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </QueryView>
      {opened && <SyncQueue integration={opened} onClose={() => setOpenId(null)} />}
      {editing && <SystemDialog current={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
      {removing && <ConfirmDialog title={`Remove ${removing.displayName}?`} confirmLabel="Remove system" isDanger isLoading={remove.isPending} onClose={() => setRemoving(null)} onConfirm={() => remove.mutate(removing.id, { onSuccess: () => setRemoving(null) })}>Nothing more is sent. Records that the other system already has stay there.</ConfirmDialog>}
    </Panel>
  );
}

function SystemDialog({ current, onClose }: { current?: Integration; onClose: () => void }) {
  const initialValues = { provider: (current?.provider ?? "FHIR_R4") as string, displayName: current?.displayName ?? "", baseUrl: current?.baseUrl ?? "", secret: "", notes: current?.notes ?? "", isActive: current?.isActive ?? false, sendExisting: false };
  return (
    <FormDialog title={current ? "Edit system" : "Add a system"} initialValues={initialValues} schema={schema} save={(values) => saveIntegration(values.provider === "HL7_V2" ? { ...values, isActive: false } : values)} refresh={[KEYS.integrations]} success="System saved" submitLabel="Save system" onClose={onClose}>
      {(form) => (
        <>
          <SelectField name="provider" label="Type" required disabled={Boolean(current)} options={toOptions(PROVIDER_LABELS)} hint="One entry per type" /><TextField name="displayName" label="Name" required />
          <TextField name="baseUrl" label="Address" type="url" placeholder="https://" hint="Records are sent to this address, followed by Patient, Appointment or Encounter" />
          <TextField name="secret" label="Access key" type="password" autoComplete="off" hint={current?.hasSecret ? "A key is saved. Leave this empty to keep it. Enter it again if you change the address." : "Sent as a Bearer token. It is stored encrypted."} />
          <TextareaField name="notes" label="Notes" hint="Do not enter passwords or keys" />
          {form.values.provider !== "HL7_V2" && <CheckboxField name="isActive" label="Send changed records to this system" hint="Turn this on only after your clinic has an agreement with its owner" />}
          {form.values.isActive && form.values.provider !== "HL7_V2" && <CheckboxField name="sendExisting" label="Also send the records you already have" />}
        </>
      )}
    </FormDialog>
  );
}
