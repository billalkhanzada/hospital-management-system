"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { CodesDialog } from "@/features/billing-checks/components/codes-dialog";
import { saveVisitCodes } from "@/features/billing-checks/service";
import { useText } from "@/i18n/use-text";
import type { Encounter } from "../types";

// Codes that the billing check needs. The doctor confirms them before signing.
export function CodesPanel({ encounter, canEdit }: { encounter: Encounter; canEdit: boolean }) {
  const { say } = useText();
  const [isEditing, setIsEditing] = useState(false);
  const { procedures, diagnoses } = encounter;
  return (
    <Panel title="Billing codes" actions={canEdit && <Button size="sm" variant="secondary" onClick={() => setIsEditing(true)}>Edit codes</Button>}>
      {procedures.length ? <ul className="space-y-1">{procedures.map((item) => <li key={item.id}><strong>{item.code}</strong> {item.name}{item.units > 1 && `, ${item.units} ${say("units")}`}</li>)}</ul> : <p className="text-ink-soft">{say("No procedure codes yet.")}</p>}
      {diagnoses.some((item) => !item.code) && <p className="mt-2 text-sm text-warn">{say("A diagnosis has no code yet.")}</p>}
      {isEditing && <CodesDialog id={encounter.id} diagnoses={diagnoses} procedures={procedures} save={saveVisitCodes} onClose={() => setIsEditing(false)} />}
    </Panel>
  );
}
