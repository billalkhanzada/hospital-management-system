"use client";
import { useText } from "@/i18n/use-text";
import { useState } from "react";
import { AppForm } from "@/components/forms/app-form";
import { FormActions, TextField } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Panel } from "@/components/ui/panel";
import type { Encounter, Vitals } from "@/features/encounters/types";
import { formatTime } from "@/utils/format";
import { useAddEntry } from "../hooks";
import { VITAL_FIELDS, vitalsSchema } from "../schema";

const EMPTY = Object.fromEntries(VITAL_FIELDS.map((field) => [field.name, ""])) as Record<string, string>;

// Lists recorded values. Blood pressure is shown as one pair.
const readings = (vitals: Vitals): [string, string][] => {
  const pressure: [string, string][] = vitals.systolic || vitals.diastolic ? [["Blood pressure", `${vitals.systolic ?? "?"}/${vitals.diastolic ?? "?"} mmHg`]] : [];
  return [...pressure, ...VITAL_FIELDS.slice(2).flatMap((field): [string, string][] => (vitals[field.name] === null ? [] : [[field.label, `${Number(vitals[field.name])} ${field.unit}`]]))];
};

export function VitalsPanel({ encounter, canEdit }: { encounter: Encounter; canEdit: boolean }) {
  const { say } = useText();
  const [isAdding, setIsAdding] = useState(false);
  const add = useAddEntry("Vitals recorded");
  const submit = async (body: Record<string, string>): Promise<void> => { await add.mutateAsync({ id: encounter.id, kind: "vitals", body }); setIsAdding(false); };
  return (
    <Panel title="Vitals" actions={canEdit && <Button size="sm" variant="secondary" onClick={() => setIsAdding(true)}>Record vitals</Button>}>
      {encounter.vitals.length ? (
        <ul className="space-y-4 divide-y divide-line">
          {encounter.vitals.map((vitals) => (
            <li key={vitals.id} className="not-first:pt-4">
              <p className="mb-2 text-sm text-ink-soft">{say("Recorded at")}{" "}{formatTime(vitals.recordedAt, encounter.location.timezone)}</p>
              <dl className="grid grid-cols-2 gap-x-5 gap-y-2.5 sm:grid-cols-3">{readings(vitals).map(([label, value]) => <div key={label}><dt className="text-[0.8125rem] text-ink-faint">{label}</dt><dd className="font-semibold">{value}</dd></div>)}</dl>
            </li>
          ))}
        </ul>
      ) : <p className="text-ink-soft">{say("No vitals recorded.")}</p>}
      {isAdding && (
        <Modal title="Record vitals" onClose={() => setIsAdding(false)}>
          <AppForm initialValues={EMPTY} schema={vitalsSchema} onSubmit={submit}>
            {(form) => (
              <>
                <div className="grid grid-cols-2 gap-4">{VITAL_FIELDS.map((field) => <TextField key={field.name} name={field.name} label={`${field.label} (${field.unit})`} inputMode="decimal" />)}</div>
                <FormActions><Button variant="secondary" onClick={() => setIsAdding(false)}>Go back</Button><Button type="submit" disabled={!form.dirty} isLoading={form.isSubmitting}>Record vitals</Button></FormActions>
              </>
            )}
          </AppForm>
        </Modal>
      )}
    </Panel>
  );
}
