"use client";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import * as Yup from "yup";
import { AppForm } from "@/components/forms/app-form";
import { FormActions, TextField } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Modal } from "@/components/ui/modal";
import { Panel } from "@/components/ui/panel";
import { EmptyState, QueryView } from "@/components/ui/states";
import { KEYS } from "@/constants/query-keys";
import { useSave } from "@/hooks/use-save";
import { useText } from "@/i18n/use-text";
import { formatDay } from "@/utils/format";
import { required } from "@/utils/validation";
import { createApiKey, deleteApiKey, fetchApiKeys, type ApiKey } from "../service";

// Keys for other health systems and lab machines that use FHIR or HL7.
export function ApiKeysPanel() {
  const { say } = useText();
  const [isAdding, setIsAdding] = useState(false);
  const [created, setCreated] = useState<string | null>(null);
  const [removing, setRemoving] = useState<ApiKey | null>(null);
  const query = useQuery({ queryKey: [KEYS.apiKeys], queryFn: fetchApiKeys });
  const create = useSave({ save: createApiKey, refresh: [KEYS.apiKeys], showError: false });
  const remove = useSave({ save: deleteApiKey, refresh: [KEYS.apiKeys], success: "Key removed" });
  const close = (): void => { setIsAdding(false); setCreated(null); };
  return (
    <Panel title="Keys for lab machines and health systems" flush className="mb-5" actions={<Button size="sm" variant="secondary" onClick={() => setIsAdding(true)}>New key</Button>}>
      <QueryView query={query} isEmpty={(rows) => !rows.length} empty={<EmptyState title="No keys yet">A key lets another system read FHIR records or send HL7 lab results.</EmptyState>}>
        {(rows) => <ul className="divide-y divide-line">{rows.map((row) => <li key={row.id} className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5"><span><span className="font-semibold">{row.name}</span><span className="block text-sm text-ink-soft"><span dir="ltr">{row.prefix}…</span>, {row.lastUsedAt ? `${say("last used")} ${formatDay(row.lastUsedAt)}` : say("never used")}</span></span><Button size="sm" variant="quiet" aria-label={`Remove key ${row.name}`} onClick={() => setRemoving(row)}>Remove</Button></li>)}</ul>}
      </QueryView>
      {isAdding && (
        <Modal title={created ? "Copy this key now" : "New key"} onClose={close} width="sm">
          {created ? <><p>{say("It is shown only once. Anyone with it can read patient records, so keep it safe.")}</p><p dir="ltr" data-testid="api-key" className="my-4 rounded-control bg-canvas px-3 py-2 text-sm break-all select-all">{created}</p><FormActions><Button onClick={close}>Done</Button></FormActions></> : (
            <AppForm initialValues={{ name: "" }} schema={Yup.object({ name: required("Name", 80) })} onSubmit={async (values) => setCreated((await create.mutateAsync(values)).key)}>
              {(form) => <><TextField name="name" label="Name" required placeholder="Blood analyser" /><FormActions><Button variant="secondary" onClick={close}>Go back</Button><Button type="submit" isLoading={form.isSubmitting}>Create key</Button></FormActions></>}
            </AppForm>
          )}
        </Modal>
      )}
      {removing && <ConfirmDialog title={`Remove key ${removing.name}?`} confirmLabel="Remove key" isDanger isLoading={remove.isPending} onClose={() => setRemoving(null)} onConfirm={() => remove.mutate(removing.id, { onSuccess: () => setRemoving(null) })}>The system that uses it stops working at once.</ConfirmDialog>}
    </Panel>
  );
}
