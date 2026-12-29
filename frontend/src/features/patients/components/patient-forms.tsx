"use client";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import * as Yup from "yup";
import { AppForm } from "@/components/forms/app-form";
import { CheckboxField, FormActions, SelectField } from "@/components/forms/fields";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonAnchor } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Facts, Panel } from "@/components/ui/panel";
import { EmptyState, QueryView } from "@/components/ui/states";
import { KEYS } from "@/constants/query-keys";
import { useActiveLocation, useCurrentUser, usePermissions } from "@/features/auth/hooks";
import { useActiveItems } from "@/features/catalogs/hooks";
import { WhatsappLink } from "@/features/follow-ups/components/whatsapp";
import { showAnswer } from "@/features/specialty-forms/answers";
import { useSave } from "@/hooks/use-save";
import { useText } from "@/i18n/use-text";
import { toast } from "@/stores/toast-store";
import { formatDateTime, formatDay } from "@/utils/format";
import { chosen } from "@/utils/validation";
import { cancelForm, fetchFilledForm, fetchSentForms, sendForm } from "../service";
import type { Patient } from "../types";

const LABELS = { SENT: "Waiting for the patient", COMPLETED: "Done", CANCELLED: "Cancelled" } as const;

// Intake and consent forms sent to one patient.
export function PatientForms({ patient, isArchived }: { patient: Patient; isArchived: boolean }) {
  const patientId = patient.id;
  const { can } = usePermissions();
  const [isSending, setIsSending] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const query = useQuery({ queryKey: [KEYS.patientForms, patientId], queryFn: () => fetchSentForms(patientId) });
  const cancel = useSave({ save: cancelForm, refresh: [KEYS.patientForms], success: "Form cancelled" });
  return (
    <Panel title="Forms" flush actions={can("patients.update") && !isArchived && <Button size="sm" variant="secondary" onClick={() => setIsSending(true)}>Send a form</Button>}>
      <QueryView query={query} isEmpty={(rows) => !rows.length} empty={<EmptyState title="No forms sent yet">Send intake questions or a consent form to sign.</EmptyState>}>
        {(rows) => (
          <ul className="divide-y divide-line">
            {rows.map((row) => (
              <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
                <span><span className="font-semibold">{row.name}</span><span className="block text-sm text-ink-soft">{formatDay(row.completedAt ?? row.createdAt)}</span></span>
                <span className="flex items-center gap-2"><Badge tone={row.status === "COMPLETED" ? "good" : row.status === "SENT" ? "warn" : "neutral"}>{LABELS[row.status]}</Badge>{can("patients.documents") && row.status === "COMPLETED" && <Button size="sm" variant="secondary" aria-label={`Open ${row.name}`} onClick={() => setOpenId(row.id)}>Open</Button>}{can("patients.documents") && row.status === "SENT" && <Button size="sm" variant="quiet" aria-label={`Cancel ${row.name}`} disabled={cancel.isPending} onClick={() => cancel.mutate(row.id)}>Cancel</Button>}</span>
              </li>
            ))}
          </ul>
        )}
      </QueryView>
      {isSending && <SendDialog patient={patient} onClose={() => setIsSending(false)} />}
      {openId && <FilledFormDialog id={openId} onClose={() => setOpenId(null)} />}
    </Panel>
  );
}

function SendDialog({ patient, onClose }: { patient: Patient; onClose: () => void }) {
  const { say } = useText();
  const { organization } = useCurrentUser();
  const [ready, setReady] = useState<{ link: string; messageId: string | null } | null>(null);
  const templates = useActiveItems("form-templates");
  const send = useSave({ save: sendForm, refresh: [KEYS.patientForms], success: "Form ready", showError: false });
  const link = ready?.link;
  const copy = (): void => { if (link) void navigator.clipboard.writeText(link).then(() => toast.success("Link copied")).catch(() => toast.error("Copying is blocked. Select the link and copy it.")); };
  if (link) {
    return (
      <Modal title="Form ready" onClose={onClose} width="sm">
        <p>{say("The patient can use this private link for 14 days. You can also open it on a tablet at the front desk.")}</p>
        <p data-testid="form-link" className="my-4 rounded-control bg-canvas px-3 py-2 text-sm break-all select-all" dir="ltr">{link}</p>
        <FormActions><Button variant="secondary" onClick={copy}>Copy link</Button><ButtonAnchor variant="secondary" href={link}>Open form</ButtonAnchor><WhatsappLink phone={patient.phone} messageId={ready.messageId} text={`Hello ${patient.firstName},\nplease fill in this form for ${organization.name}: ${link}`} /></FormActions>
      </Modal>
    );
  }
  return (
    <Modal title="Send a form" onClose={onClose} width="sm">
      <AppForm initialValues={{ templateId: "", sendMessage: true }} schema={Yup.object({ templateId: chosen("Form") })} onSubmit={async (values) => setReady(await send.mutateAsync({ patientId: patient.id, ...values }))}>
        {(form) => <><SelectField name="templateId" label="Form" required placeholder="Choose" options={templates.map((item) => ({ value: item.id, label: item.name }))} /><CheckboxField name="sendMessage" label="Send the link to the patient" hint="By email, or by you on WhatsApp" /><FormActions><Button variant="secondary" onClick={onClose}>Go back</Button><Button type="submit" isLoading={form.isSubmitting}>Create link</Button></FormActions></>}
      </AppForm>
    </Modal>
  );
}

function FilledFormDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { say } = useText();
  const { timezone } = useActiveLocation();
  const query = useQuery({ queryKey: [KEYS.patientForms, "filled", id], queryFn: () => fetchFilledForm(id), placeholderData: undefined });
  return (
    <Modal title={query.data?.name ?? "Form"} onClose={onClose}>
      <QueryView query={query}>
        {(form) => (
          <>
            {form.body && <p className="mb-5 whitespace-pre-line">{form.body}</p>}
            <Facts className="sm:grid-cols-1" items={form.fields.map((field) => [field.label, showAnswer(field, form.answers?.[field.key])])} />
            {form.signature && (
              <div className="mt-5 border-t border-line pt-4">
                <p className="text-sm text-ink-soft">{say("Signed by")} <strong className="text-ink">{form.signerName}</strong>, {form.completedAt && formatDateTime(form.completedAt, timezone)}</p>
                {/* eslint-disable-next-line @next/next/no-img-element -- a small picture inside the answer */}
                <img src={form.signature} alt={say("Signature")} className="mt-2 max-h-32 rounded-control border border-line bg-white" />
              </div>
            )}
          </>
        )}
      </QueryView>
    </Modal>
  );
}
