"use client";
import Link from "next/link";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { useCurrentUser } from "@/features/auth/hooks";
import type { Encounter } from "@/features/encounters/types";
import { useText } from "@/i18n/use-text";
import { CancelPrescriptionButton } from "./cancel-prescription";
import { MedicineList } from "./medicine-list";
import { PrescriptionDialog } from "./prescription-dialog";

export function VisitPrescriptions({ encounter, canEdit }: { encounter: Encounter; canEdit: boolean }) {
  const { say } = useText();
  const { doctorId } = useCurrentUser();
  const [isAdding, setIsAdding] = useState(false);
  return (
    <Panel title="Prescriptions" actions={canEdit && doctorId && <Button size="sm" variant="secondary" onClick={() => setIsAdding(true)}>Write prescription</Button>}>
      {encounter.prescriptions.length ? (
        <ul className="space-y-4 divide-y divide-line">
          {encounter.prescriptions.map((item) => (
            <li key={item.id} className="not-first:pt-4">
              {item.status === "CANCELLED" && <p className="mb-1.5"><Badge tone="bad">Cancelled</Badge> <span className="text-sm text-ink-soft">{item.cancelReason}</span></p>}
              <MedicineList items={item.items} />{item.notes && <p className="mt-1.5 text-sm text-ink-soft">{item.notes}</p>}
              <div className="mt-2 flex flex-wrap items-center gap-3"><Link href={`/encounters/${encounter.id}/prescriptions/${item.id}`} className="text-sm font-semibold text-brand hover:underline">{say("Print prescription")}</Link>{item.status === "ACTIVE" && <CancelPrescriptionButton id={item.id} />}</div>
            </li>
          ))}
        </ul>
      ) : <p className="text-ink-soft">{say("Nothing prescribed.")}</p>}
      {isAdding && <PrescriptionDialog encounterId={encounter.id} onClose={() => setIsAdding(false)} />}
    </Panel>
  );
}
