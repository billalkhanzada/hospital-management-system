"use client";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import * as Yup from "yup";
import { AppForm } from "@/components/forms/app-form";
import { CheckboxField, FormActions, SelectField } from "@/components/forms/fields";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonAnchor } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Modal } from "@/components/ui/modal";
import { Facts, Panel } from "@/components/ui/panel";
import { EmptyState, QueryView } from "@/components/ui/states";
import { KEYS } from "@/constants/query-keys";
import { useActiveLocation, useCurrentUser, usePermissions } from "@/features/auth/hooks";
import { useActiveItems } from "@/features/catalogs/hooks";
import { WhatsappLink } from "@/features/follow-ups/components/whatsapp";
import { showAnswer, visibleFields } from "@/features/specialty-forms/answers";
import { useSave } from "@/hooks/use-save";
import { useText } from "@/i18n/use-text";
import { toast } from "@/stores/toast-store";
import { formatDateTime, formatDay } from "@/utils/format";
import { chosen } from "@/utils/validation";
import { cancelForm, fetchFilledForm, fetchSentForms, sendBack, sendForm } from "../service";
import type { Patient, SentForm } from "../types";

export const FORM_LABELS = { SENT: "Waiting for the patient", NEEDS_CORRECTION: "Needs correction", COMPLETED: "Done", CANCELLED: "Cancelled" } as const;
export const FORM_TONES = { SENT: "warn", NEEDS_CORRECTION: "bad", COMPLETED: "good", CANCELLED: "neutral" } as const;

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
                <span><span className="font-semibold">{row.name}</span><span className="block text-sm text-ink-soft">{formatDay(row.completedAt ?? row.createdAt)}</span><MissingAnswers form={row} /></span>
                <span className="flex items-center gap-2"><Badge tone={FORM_TONES[row.status]}>{FORM_LABELS[row.status]}</Badge>{can("patients.documents") && row.status !== "CANCELLED" && <Button size="sm" variant="secondary" aria-label={`Open ${row.name}`} onClick={() => setOpenId(row.id)}>Open</Button>}{can("patients.documents") && (row.status === "SENT" || row.status === "NEEDS_CORRECTION") && <Button size="sm" variant="quiet" aria-label={`Cancel ${row.name}`} disabled={cancel.isPending} onClick={() => cancel.mutate(row.id)}>Cancel</Button>}</span>
              </li>
            ))}
          </ul>
        )}
      </QueryView>
      {isSending && <SendDialog patient={patient} onClose={() => setIsSending(false)} />}
      {openId && <FilledFormDialog id={openId} patient={patient} onClose={() => setOpenId(null)} />}
    </Panel>
  );
}

// Tells staff what the patient still has to answer.
export function MissingAnswers({ form }: { form: Pick<SentForm, "missing" | "savedAt" | "status" | "correctionNote"> }) {
  const { say } = useText();
  if (form.status !== "SENT" && form.status !== "NEEDS_CORRECTION") return null;
  return <span className="block text-sm text-warn">{form.correctionNote && <span className="block">{say("To correct:")} {form.correctionNote}</span>}{say(form.savedAt ? "Started." : "Not started.")} {form.missing.length > 0 && `${say("Missing:")} ${form.missing.join(", ")}`}</span>;
}

type FormReadyProps = { link: string; messageId: string | null; patient: Pick<Patient, "firstName"> & { phone?: string }; text: string; onClose: () => void };

// Shows the private link. It is shown only once.
function FormReady({ link, messageId, patient, text, onClose }: FormReadyProps) {
  const { say } = useText();
  const { organization } = useCurrentUser();
  const copy = (): void => { void navigator.clipboard.writeText(link).then(() => toast.success("Link copied")).catch(() => toast.error("Copying is blocked. Select the link and copy it.")); };
  return (
    <Modal title="Form ready" onClose={onClose} width="sm">
      <p>{say("The patient can use this private link for 14 days. You can also open it on a tablet at the front desk.")}</p>
      <p data-testid="form-link" className="my-4 rounded-control bg-canvas px-3 py-2 text-sm break-all select-all" dir="ltr">{link}</p>
      <FormActions><Button variant="secondary" onClick={copy}>Copy link</Button><ButtonAnchor variant="secondary" href={link}>Open form</ButtonAnchor>{patient.phone && <WhatsappLink phone={patient.phone} messageId={messageId} text={`Hello ${patient.firstName},\n${text} ${organization.name}: ${link}`} />}</FormActions>
    </Modal>
  );
}

function SendDialog({ patient, onClose }: { patient: Patient; onClose: () => void }) {
  const [ready, setReady] = useState<{ link: string; messageId: string | null } | null>(null);
  const templates = useActiveItems("form-templates");
  const send = useSave({ save: sendForm, refresh: [KEYS.patientForms], success: "Form ready", showError: false });
  if (ready) return <FormReady {...ready} patient={patient} text="please fill in this form for" onClose={onClose} />;
  return (
    <Modal title="Send a form" onClose={onClose} width="sm">
      <AppForm initialValues={{ templateId: "", sendMessage: true }} schema={Yup.object({ templateId: chosen("Form") })} onSubmit={async (values) => setReady(await send.mutateAsync({ patientId: patient.id, ...values }))}>
        {(form) => <><SelectField name="templateId" label="Form" required placeholder="Choose" options={templates.map((item) => ({ value: item.id, label: item.name }))} /><CheckboxField name="sendMessage" label="Send the link to the patient" hint="By email, or by you on WhatsApp" /><FormActions><Button variant="secondary" onClick={onClose}>Go back</Button><Button type="submit" isLoading={form.isSubmitting}>Create link</Button></FormActions></>}
      </AppForm>
    </Modal>
  );
}

export function FilledFormDialog({ id, patient, onClose }: { id: string; patient: FormReadyProps["patient"]; onClose: () => void }) {
  const { say } = useText();
  const { timezone } = useActiveLocation();
  const { can } = usePermissions();
  const [isReturning, setIsReturning] = useState(false);
  const back = useSave({ save: sendBack, refresh: [KEYS.patientForms], success: "Form sent back" });
  const query = useQuery({ queryKey: [KEYS.patientForms, "filled", id], queryFn: () => fetchFilledForm(id), placeholderData: undefined });
  if (back.data) return <FormReady {...back.data} patient={patient} text="please correct this form for" onClose={onClose} />;
  if (isReturning) return <ConfirmDialog title="Send this form back?" confirmLabel="Send back" reasonLabel="What should the patient correct?" isLoading={back.isPending} onClose={() => setIsReturning(false)} onConfirm={(note) => back.mutate({ id, note })}>The patient gets the same form with your note. Their answers stay filled in.</ConfirmDialog>;
  return (
    <Modal title={query.data?.name ?? "Form"} onClose={onClose}>
      <QueryView query={query}>
        {(form) => (
          <>
            {form.body && <p className="mb-5 whitespace-pre-line">{form.body}</p>}
            <Facts className="sm:grid-cols-1" items={visibleFields(form.fields, form.answers ?? {}).map((field) => [field.label, showAnswer(field, form.answers?.[field.key])])} />
            {form.kind === "INTAKE" && form.status === "COMPLETED" && can("patients.update") && <FormActions><Button variant="secondary" onClick={() => setIsReturning(true)}>Ask for a correction</Button></FormActions>}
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
