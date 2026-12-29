"use client";
import { useText } from "@/i18n/use-text";
import { useState } from "react";
import { AppForm } from "@/components/forms/app-form";
import { FormActions, SelectField, TextareaField, TextField } from "@/components/forms/fields";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Panel } from "@/components/ui/panel";
import type { Encounter } from "@/features/encounters/types";
import { useAddEntry } from "../hooks";
import { diagnosisSchema, planSchema } from "../schema";

type PanelProps = { encounter: Encounter; canEdit: boolean };

export function DiagnosesPanel({ encounter, canEdit }: PanelProps) {
  const { say } = useText();
  const [isAdding, setIsAdding] = useState(false);
  const add = useAddEntry("Diagnosis added");
  return (
    <Panel title="Diagnosis" actions={canEdit && <Button size="sm" variant="secondary" onClick={() => setIsAdding(true)}>Add diagnosis</Button>}>
      {encounter.diagnoses.length ? (
        <ul className="space-y-2.5">{encounter.diagnoses.map((item) => <li key={item.id} className="flex items-start justify-between gap-3"><span><span className="font-semibold">{item.description}</span>{item.code && <span className="text-ink-soft"> ({item.code})</span>}</span><Badge tone={item.type === "PRIMARY" ? "brand" : "neutral"}>{item.type === "PRIMARY" ? "Primary" : "Secondary"}</Badge></li>)}</ul>
      ) : <p className="text-ink-soft">{say("No diagnosis recorded.")}</p>}
      {isAdding && (
        <Modal title="Add diagnosis" onClose={() => setIsAdding(false)} width="sm">
          <AppForm initialValues={{ description: "", code: "", type: encounter.diagnoses.length ? "SECONDARY" : "PRIMARY" }} schema={diagnosisSchema} onSubmit={async (body) => { await add.mutateAsync({ id: encounter.id, kind: "diagnoses", body }); setIsAdding(false); }}>
            {(form) => (
              <>
                <TextField name="description" label="Diagnosis" required /><div className="grid grid-cols-2 gap-4"><TextField name="code" label="Code" hint="For example ICD-10" /><SelectField name="type" label="Type" required options={[{ value: "PRIMARY", label: "Primary" }, { value: "SECONDARY", label: "Secondary" }]} /></div>
                <FormActions><Button variant="secondary" onClick={() => setIsAdding(false)}>Go back</Button><Button type="submit" isLoading={form.isSubmitting}>Add diagnosis</Button></FormActions>
              </>
            )}
          </AppForm>
        </Modal>
      )}
    </Panel>
  );
}

export function TreatmentPlansPanel({ encounter, canEdit }: PanelProps) {
  const { say } = useText();
  const [isAdding, setIsAdding] = useState(false);
  const add = useAddEntry("Treatment plan added");
  return (
    <Panel title="Treatment plan" actions={canEdit && <Button size="sm" variant="secondary" onClick={() => setIsAdding(true)}>Add plan</Button>}>
      {encounter.treatmentPlans.length ? (
        <ul className="space-y-4">{encounter.treatmentPlans.map((plan) => <li key={plan.id}><p className="font-semibold">{plan.title}{plan.sessionsPlanned && <span className="font-normal text-ink-soft">, {plan.sessionsPlanned}{" "}{say("sessions")}</span>}</p><p className="whitespace-pre-line text-ink-soft">{plan.detail}</p></li>)}</ul>
      ) : <p className="text-ink-soft">{say("No treatment plan yet.")}</p>}
      {isAdding && (
        <Modal title="Add treatment plan" onClose={() => setIsAdding(false)}>
          <AppForm initialValues={{ title: "", detail: "", sessionsPlanned: "" }} schema={planSchema} onSubmit={async (body) => { await add.mutateAsync({ id: encounter.id, kind: "treatment-plans", body }); setIsAdding(false); }}>
            {(form) => (
              <>
                <TextField name="title" label="Title" required /><TextareaField name="detail" label="Plan" required rows={5} /><TextField name="sessionsPlanned" label="Sessions planned" inputMode="numeric" className="sm:w-48" />
                <FormActions><Button variant="secondary" onClick={() => setIsAdding(false)}>Go back</Button><Button type="submit" isLoading={form.isSubmitting}>Add plan</Button></FormActions>
              </>
            )}
          </AppForm>
        </Modal>
      )}
    </Panel>
  );
}
