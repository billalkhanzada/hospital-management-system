"use client";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Panel } from "@/components/ui/panel";
import { EmptyState, QueryView } from "@/components/ui/states";
import { KEYS } from "@/constants/query-keys";
import { PatientFormFill } from "@/features/public/components/patient-form-fill";
import { uploadToForm } from "@/features/public/service";
import { useSave } from "@/hooks/use-save";
import { formatDay } from "@/utils/format";
import { fetchPortalForms, savePortalForm, sendPortalForm } from "../service";
import type { PortalForm } from "../types";

export function PortalForms({ patientId }: { patientId: string }) {
  const [filling, setFilling] = useState<PortalForm | null>(null);
  const query = useQuery({ queryKey: [KEYS.portal, "forms"], queryFn: fetchPortalForms });
  const send = useSave({ save: sendPortalForm, refresh: [KEYS.portal], success: "Thank you, we have your form", showError: false });
  return (
    <Panel title="Forms" flush>
      <QueryView query={query} isEmpty={(rows) => !rows.some((row) => row.patientId === patientId)} empty={<EmptyState title="No forms to fill in" />}>
        {(rows) => (
          <ul className="divide-y divide-line">
            {rows.filter((row) => row.patientId === patientId).map((row) => (
              <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-5">
                <p className="font-semibold">{row.name}</p>
                {row.status !== "COMPLETED" ? <Button size="sm" onClick={() => setFilling(row)}>{row.status === "NEEDS_CORRECTION" ? "Correct" : row.kind === "CONSENT" ? "Read and sign" : row.savedAt ? "Continue" : "Fill in"}</Button> : <span className="flex items-center gap-2 text-sm text-ink-soft">{formatDay(row.completedAt)} <Badge tone="good">Done</Badge></span>}
              </li>
            ))}
          </ul>
        )}
      </QueryView>
      {filling && <Modal title={filling.name} onClose={() => { setFilling(null); void query.refetch(); }} width="lg"><PatientFormFill form={filling} onSend={async (input) => { await send.mutateAsync({ id: filling.id, ...input }); setFilling(null); }} onSave={(answers) => savePortalForm({ id: filling.id, answers })} onFile={(key, file) => uploadToForm(`/portal/forms/${filling.id}/files`, key, file)} /></Modal>}
    </Panel>
  );
}
