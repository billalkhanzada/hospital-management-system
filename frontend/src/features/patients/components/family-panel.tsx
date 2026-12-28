"use client";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import * as Yup from "yup";
import { FormDialog } from "@/components/forms/form-dialog";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { QueryView } from "@/components/ui/states";
import { KEYS } from "@/constants/query-keys";
import { useActiveLocation, usePermissions } from "@/features/auth/hooks";
import { useSave } from "@/hooks/use-save";
import { useText } from "@/i18n/use-text";
import { formatDateTime, fullName } from "@/utils/format";
import { chosen } from "@/utils/validation";
import { fetchFamily, linkRelative, unlinkRelative } from "../service";
import { PatientPicker } from "./patient-picker";

// Links people so that one portal sign-in shows the whole family.
export function FamilyPanel({ patientId, isArchived }: { patientId: string; isArchived: boolean }) {
  const { say } = useText();
  const { can } = usePermissions();
  const { timezone } = useActiveLocation();
  const [isAdding, setIsAdding] = useState(false);
  const canEdit = can("patients.update") && !isArchived;
  const query = useQuery({ queryKey: [KEYS.family, patientId], queryFn: () => fetchFamily(patientId) });
  const unlink = useSave({ save: unlinkRelative, refresh: [KEYS.family], success: "Link removed" });
  return (
    <Panel title="Family and portal" actions={canEdit && <Button size="sm" variant="secondary" onClick={() => setIsAdding(true)}>Link family member</Button>}>
      <QueryView query={query}>
        {(family) => (
          <>
            {family.members.length ? <ul className="space-y-2">{family.members.map((member) => <li key={member.id} className="flex items-center justify-between gap-3"><span><Link href={`/patients/${member.id}`} className="font-semibold text-brand hover:underline">{fullName(member)}</Link> <span className="text-sm text-ink-soft">{member.patientNumber}</span></span>{canEdit && family.linkedIds.includes(member.id) && <Button size="sm" variant="quiet" disabled={unlink.isPending} aria-label={`Unlink ${fullName(member)}`} onClick={() => unlink.mutate({ patientId, relativeId: member.id })}>Unlink</Button>}</li>)}</ul> : <p className="text-ink-soft">{say("Nobody is linked.")}</p>}
            <p className="mt-4 text-sm text-ink-soft">{family.lastLoginAt ? `${say("Last portal sign-in")} ${formatDateTime(family.lastLoginAt, timezone)}` : say("Has not used the patient portal yet.")}</p>
          </>
        )}
      </QueryView>
      {isAdding && (
        <FormDialog title="Link family member" width="sm" initialValues={{ relativeId: "" }} schema={Yup.object({ relativeId: chosen("Family member") })} save={({ relativeId }) => linkRelative({ patientId, relativeId })} refresh={[KEYS.family]} success="Family member linked" submitLabel="Link" onClose={() => setIsAdding(false)}>
          {() => <><p className="text-sm text-ink-soft">{say("In the portal this patient will see the linked person's appointments, results and bills. Make sure both agree.")}</p><PatientPicker name="relativeId" label="Family member" required /></>}
        </FormDialog>
      )}
    </Panel>
  );
}
