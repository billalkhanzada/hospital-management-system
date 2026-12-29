"use client";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import * as Yup from "yup";
import { AppForm } from "@/components/forms/app-form";
import { FormActions, TextareaField } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { PageHeader, Panel } from "@/components/ui/panel";
import { KEYS } from "@/constants/query-keys";
import { usePermissions } from "@/features/auth/hooks";
import { useSave } from "@/hooks/use-save";
import { useText } from "@/i18n/use-text";
import { formatDay, fullName } from "@/utils/format";
import { exportRecord, fetchDuplicates, keepSeparate, openInEmergency, setRestricted } from "../service";
import type { Patient } from "../types";

const reasonSchema = Yup.object({ reason: Yup.string().trim().min(10, "Write at least 10 letters").max(500, "Use at most 500 letters").required("Reason is required") });

// Shown instead of a restricted record. The reason is stored and the person in charge is told.
export function EmergencyGate({ patientId }: { patientId: string }) {
  const { say } = useText();
  const open = useSave({ save: openInEmergency, refresh: [KEYS.patients], success: "Record open for one hour", showError: false });
  return (
    <>
      <PageHeader title="Restricted record" />
      <Panel>
        <p className="max-w-prose">{say("Only the treating team can open this record. In an emergency you can open it for one hour. Your name and reason are stored, and the clinic's admin is told at once.")}</p>
        <AppForm className="mt-5 max-w-xl" initialValues={{ reason: "" }} schema={reasonSchema} onSubmit={({ reason }) => open.mutateAsync({ id: patientId, reason })}>
          {(form) => <><TextareaField name="reason" label="Reason" required hint="Do not write clinical details here" /><FormActions><Button type="submit" variant="danger" isLoading={form.isSubmitting}>Open in an emergency</Button></FormActions></>}
        </AppForm>
      </Panel>
    </>
  );
}

// Points out records that may be the same person. Staff decide; nothing is merged.
export function DuplicateNotice({ patientId }: { patientId: string }) {
  const { say } = useText();
  const { can } = usePermissions();
  const { data } = useQuery({ queryKey: [KEYS.patients, patientId, "duplicates"], queryFn: () => fetchDuplicates(patientId), placeholderData: undefined });
  const separate = useSave({ save: keepSeparate, refresh: [KEYS.patients], success: "Marked as different people" });
  if (!data?.length) return null;
  return (
    <section aria-label={say("Possible duplicate")} className="mb-5 rounded-control bg-warn-tint px-4 py-3 text-warn">
      <p className="font-semibold">{say("This may be the same person as:")}</p>
      <ul className="mt-1 space-y-2">
        {data.map((other) => (
          <li key={other.id} className="flex flex-wrap items-center justify-between gap-2"><span><Link href={`/patients/${other.id}`} className="font-semibold underline">{fullName(other)}</Link>, {other.patientNumber}, {formatDay(other.dateOfBirth)}, <span dir="ltr">{other.phone}</span></span>{can("patients.update") && <Button size="sm" variant="secondary" disabled={separate.isPending} onClick={() => separate.mutate({ id: patientId, otherId: other.id })}>Different people</Button>}</li>
        ))}
      </ul>
    </section>
  );
}

// Downloads the full record, or limits who can open it.
export function RecordDialog({ patient, onClose }: { patient: Patient; onClose: () => void }) {
  const { say } = useText();
  const { can } = usePermissions();
  const download = useSave({ save: exportRecord, refresh: [], success: "Record downloaded" });
  const restrict = useSave({ save: setRestricted, refresh: [KEYS.patients], success: patient.isRestricted ? "Record open to the team again" : "Record restricted" });
  return (
    <Modal title="Record" onClose={onClose} width="sm">
      {can("encounters.view") && can("patients.documents") && (
        <section><h3 className="font-bold">{say("Full record")}</h3><p className="mt-1 text-sm text-ink-soft">{say("Visits, history, medicines, orders and forms in one file. The download is written to the audit log.")}</p>
          <div className="mt-3 flex flex-wrap gap-2"><Button isLoading={download.isPending} onClick={() => download.mutate({ patient, format: "html" })}>Download to read</Button><Button variant="secondary" disabled={download.isPending} onClick={() => download.mutate({ patient, format: "json" })}>Download for other software</Button></div>
        </section>
      )}
      {can("records.restricted") && (
        <section className="mt-6 border-t border-line pt-5"><h3 className="font-bold">{say("Who can open it")}</h3><p className="mt-1 text-sm text-ink-soft">{say(patient.isRestricted ? "Only the treating team opens this record. Others must give a reason." : "Everyone at this location with the right role can open it.")}</p>
          <Button className="mt-3" variant="secondary" isLoading={restrict.isPending} onClick={() => restrict.mutate({ id: patient.id, isRestricted: !patient.isRestricted }, { onSuccess: onClose })}>{patient.isRestricted ? "Remove the restriction" : "Restrict this record"}</Button>
        </section>
      )}
    </Modal>
  );
}
