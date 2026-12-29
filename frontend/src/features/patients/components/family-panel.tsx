"use client";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import * as Yup from "yup";
import { FormActions } from "@/components/forms/fields";
import { FormDialog } from "@/components/forms/form-dialog";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Panel } from "@/components/ui/panel";
import { QueryView } from "@/components/ui/states";
import { KEYS } from "@/constants/query-keys";
import { useActiveLocation, useCurrentUser, usePermissions } from "@/features/auth/hooks";
import { WhatsappLink } from "@/features/follow-ups/components/whatsapp";
import { useSave } from "@/hooks/use-save";
import { useText } from "@/i18n/use-text";
import { formatDateTime, fullName } from "@/utils/format";
import { chosen } from "@/utils/validation";
import { createPortalCode, fetchFamily, linkRelative, unlinkRelative } from "../service";
import type { Patient } from "../types";
import { PatientPicker } from "./patient-picker";

// Links people so that one portal sign-in shows the whole family.
export function FamilyPanel({ patient, isArchived }: { patient: Patient; isArchived: boolean }) {
  const patientId = patient.id;
  const { say } = useText();
  const { can } = usePermissions();
  const { timezone } = useActiveLocation();
  const [isAdding, setIsAdding] = useState(false);
  const canEdit = can("patients.update") && !isArchived;
  const query = useQuery({ queryKey: [KEYS.family, patientId], queryFn: () => fetchFamily(patientId) });
  const code = useSave({ save: createPortalCode, refresh: [] });
  const unlink = useSave({ save: unlinkRelative, refresh: [KEYS.family], success: "Link removed" });
  return (
    <Panel title="Family and portal" actions={canEdit && <><Button size="sm" variant="secondary" isLoading={code.isPending} onClick={() => code.mutate(patientId)}>Portal code</Button><Button size="sm" variant="secondary" onClick={() => setIsAdding(true)}>Link family member</Button></>}>
      <QueryView query={query}>
        {(family) => (
          <>
            {family.members.length ? <ul className="space-y-2">{family.members.map((member) => <li key={member.id} className="flex items-center justify-between gap-3"><span><Link href={`/patients/${member.id}`} className="font-semibold text-brand hover:underline">{fullName(member)}</Link> <span className="text-sm text-ink-soft">{member.patientNumber}</span></span>{canEdit && family.linkedIds.includes(member.id) && <Button size="sm" variant="quiet" disabled={unlink.isPending} aria-label={`Unlink ${fullName(member)}`} onClick={() => unlink.mutate({ patientId, relativeId: member.id })}>Unlink</Button>}</li>)}</ul> : <p className="text-ink-soft">{say("Nobody is linked.")}</p>}
            <p className="mt-4 text-sm text-ink-soft">{family.lastLoginAt ? `${say("Last portal sign-in")} ${formatDateTime(family.lastLoginAt, timezone)}` : say("Has not used the patient portal yet.")}</p>
          </>
        )}
      </QueryView>
      {code.data && <CodeDialog patient={patient} {...code.data} onClose={code.reset} />}
      {isAdding && (
        <FormDialog title="Link family member" width="sm" initialValues={{ relativeId: "" }} schema={Yup.object({ relativeId: chosen("Family member") })} save={({ relativeId }) => linkRelative({ patientId, relativeId })} refresh={[KEYS.family]} success="Family member linked" submitLabel="Link" onClose={() => setIsAdding(false)}>
          {() => <><p className="text-sm text-ink-soft">{say("In the portal this patient will see the linked person's appointments, results and bills. Make sure both agree.")}</p><PatientPicker name="relativeId" label="Family member" required /></>}
        </FormDialog>
      )}
    </Panel>
  );
}

// Shown once. Staff send it to the patient's own number.
function CodeDialog({ patient, code, hours, onClose }: { patient: Patient; code: string; hours: number; onClose: () => void }) {
  const { say } = useText();
  const { organization } = useCurrentUser();
  const address = `${window.location.origin}/portal?clinic=${organization.slug}`;
  const text = `Hello ${patient.firstName},\nopen ${address} and sign in with your phone number ${patient.phone}.\nYour code is ${code}. It works once, for ${hours} hours. Never share it with anyone.`;
  return (
    <Modal title="Portal code" onClose={onClose} width="sm">
      <p>{say("The patient signs in with their phone number and this code. It works once, for 24 hours.")}</p>
      <p data-testid="portal-code" className="my-4 rounded-control bg-canvas px-3 py-3 text-center text-2xl font-bold tracking-widest select-all" dir="ltr">{code}</p>
      <FormActions><Button variant="secondary" onClick={onClose}>Close</Button><WhatsappLink phone={patient.phone} text={text} /></FormActions>
    </Modal>
  );
}
