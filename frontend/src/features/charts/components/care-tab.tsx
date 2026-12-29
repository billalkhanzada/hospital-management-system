"use client";
import { FieldArray } from "formik";
import { Plus, X } from "@/components/ui/icons";
import Link from "next/link";
import { useState } from "react";
import * as Yup from "yup";
import { SelectField, TextareaField, TextField } from "@/components/forms/fields";
import { FormDialog } from "@/components/forms/form-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { QueryView } from "@/components/ui/states";
import { KEYS } from "@/constants/query-keys";
import { useActiveLocation, usePermissions } from "@/features/auth/hooks";
import { useActiveItems } from "@/features/catalogs/hooks";
import { LabCaseTable } from "@/features/labs/components/lab-cases-screen";
import { LabOrdersPanel } from "@/features/labs/components/labs-screen";
import { StockUsePanel } from "@/features/stock/components/stock-use-panel";
import { useSave } from "@/hooks/use-save";
import { useText } from "@/i18n/use-text";
import type { PatientRef } from "@/types/api";
import { formatDay, localDay } from "@/utils/format";
import { chosen, numberIn, optional, required } from "@/utils/validation";
import { useRecords } from "../hooks";
import { addRecord, endExercisePlan, LETTER_LABELS } from "../service";
import { ExerciseList } from "./exercise-list";

type PartProps = { patientId: string; canEdit: boolean };

// Lab orders, vaccinations, home exercises, dental lab work, letters and used supplies.
export function CareTab({ patient, isArchived }: { patient: PatientRef; isArchived: boolean }) {
  const { can } = usePermissions();
  const props = { patientId: patient.id, canEdit: can("encounters.update") && !isArchived };
  return (
    <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-2">
      {can("labs.view") && <LabOrdersPanel patient={patient} canOrder={can("labs.manage") && !isArchived} />}
      <VaccinationsPanel {...props} /><ExercisePlansPanel {...props} /><LettersPanel patientId={patient.id} /><StockUsePanel patientId={patient.id} />
      <LabWorkPanel {...props} />
    </div>
  );
}

const Nothing = ({ children }: { children: string }) => { const { say } = useText(); return <p className="text-ink-soft">{say(children)}</p>; };

function VaccinationsPanel({ patientId, canEdit }: PartProps) {
  const { say } = useText();
  const { timezone } = useActiveLocation();
  const [isAdding, setIsAdding] = useState(false);
  const today = localDay(new Date(), timezone);
  const query = useRecords(patientId, "vaccinations");
  return (
    <Panel title="Vaccinations" actions={canEdit && <Button size="sm" variant="secondary" onClick={() => setIsAdding(true)}>Add vaccination</Button>}>
      <QueryView query={query} isEmpty={(rows) => !rows.length} empty={<Nothing>No vaccinations recorded.</Nothing>}>{(rows) => <ul className="space-y-3">{rows.map((row) => <li key={row.id}><p className="font-semibold">{row.vaccine}{row.dose && `, ${row.dose}`}</p><p className="text-sm text-ink-soft">{say("Given")} {formatDay(row.givenOn)}{row.lotNumber && `, ${say("lot")} ${row.lotNumber}`}{row.nextDueOn && `, ${say("next")} ${formatDay(row.nextDueOn)}`}</p></li>)}</ul>}</QueryView>
      {isAdding && (
        <FormDialog title="Add vaccination" initialValues={{ vaccine: "", dose: "", givenOn: today, lotNumber: "", nextDueOn: "" }} schema={Yup.object({ vaccine: required("Vaccine", 120), dose: optional("Dose", 40), givenOn: chosen("Date given"), lotNumber: optional("Lot number", 60) })} save={(values) => addRecord({ patientId, kind: "vaccinations", ...values })} refresh={[KEYS.records]} success="Vaccination added" submitLabel="Save vaccination" onClose={() => setIsAdding(false)}>
          {() => <div className="grid gap-4 sm:grid-cols-2"><TextField name="vaccine" label="Vaccine" required /><TextField name="dose" label="Dose" placeholder="First dose" /><TextField name="givenOn" label="Date given" type="date" required max={today} /><TextField name="lotNumber" label="Lot number" /><TextField name="nextDueOn" label="Next due date" type="date" min={today} /></div>}
        </FormDialog>
      )}
    </Panel>
  );
}

const planSchema = Yup.object({ title: required("Title", 120), items: Yup.array().of(Yup.object({ exerciseId: chosen("Exercise"), sets: numberIn("Sets", 1, 50).required("Sets are required"), repetitions: numberIn("Repetitions", 1, 500).required("Repetitions are required"), frequency: required("How often", 80) })) });
const emptyExercise = () => ({ key: crypto.randomUUID(), exerciseId: "", sets: "3", repetitions: "10", frequency: "" });

function ExercisePlansPanel({ patientId, canEdit }: PartProps) {
  const { say } = useText();
  const [isAdding, setIsAdding] = useState(false);
  const exercises = useActiveItems("exercises");
  const query = useRecords(patientId, "exercise-plans");
  const end = useSave({ save: endExercisePlan, refresh: [KEYS.records], success: "Exercise plan ended" });
  return (
    <Panel title="Home exercises" actions={canEdit && <Button size="sm" variant="secondary" onClick={() => setIsAdding(true)}>New exercise plan</Button>}>
      <QueryView query={query} isEmpty={(rows) => !rows.length} empty={<Nothing>No home exercises yet.</Nothing>}>
        {(rows) => <ul className="space-y-6">{rows.map((row) => <li key={row.id}><div className="mb-2 flex flex-wrap items-center justify-between gap-2"><h3 className="font-bold">{row.title} <span className="text-sm font-normal text-ink-soft">{formatDay(row.createdAt)}</span></h3>{row.endedAt ? <Badge>Ended</Badge> : canEdit && <Button size="sm" variant="quiet" disabled={end.isPending} aria-label={`End ${row.title}`} onClick={() => end.mutate({ patientId, id: row.id })}>End plan</Button>}</div>{!row.endedAt && <ExerciseList items={row.items} />}</li>)}</ul>}
      </QueryView>
      {isAdding && (
        <FormDialog title="New exercise plan" width="lg" initialValues={{ title: "", items: [emptyExercise()] }} schema={planSchema} save={(values) => addRecord({ patientId, kind: "exercise-plans", ...values })} refresh={[KEYS.records]} success="Exercise plan saved" submitLabel="Save exercise plan" onClose={() => setIsAdding(false)}>
          {(form) => (
            <>
              <TextField name="title" label="Title" required placeholder="Lower back, week 1" />
              <FieldArray name="items">
                {(list) => (
                  <>
                    {form.values.items.map((item, index) => (
                      <fieldset key={item.key} className="rounded-control border border-line p-4">
                        <legend className="px-1.5 text-sm font-bold">{say("Exercise")} {index + 1}</legend>
                        <div className="grid gap-4 sm:grid-cols-2"><SelectField name={`items.${index}.exerciseId`} label="Exercise" required placeholder="Choose" options={exercises.map((exercise) => ({ value: exercise.id, label: exercise.name }))} /><TextField name={`items.${index}.frequency`} label="How often" required placeholder="Twice a day" /><TextField name={`items.${index}.sets`} label="Sets" inputMode="numeric" required /><TextField name={`items.${index}.repetitions`} label="Repetitions" inputMode="numeric" required /></div>
                        {form.values.items.length > 1 && <Button variant="quiet" size="sm" className="mt-3" onClick={() => list.remove(index)}><X className="size-4" aria-hidden /> {say("Remove exercise")} {index + 1}</Button>}
                      </fieldset>
                    ))}
                    <Button variant="secondary" size="sm" onClick={() => list.push(emptyExercise())}><Plus className="size-4" aria-hidden /> Add another exercise</Button>
                  </>
                )}
              </FieldArray>
            </>
          )}
        </FormDialog>
      )}
    </Panel>
  );
}

function LettersPanel({ patientId }: { patientId: string }) {
  const { say } = useText();
  const query = useRecords(patientId, "letters");
  return <Panel title="Letters and certificates"><QueryView query={query} isEmpty={(rows) => !rows.length} empty={<Nothing>Doctors write letters during a visit.</Nothing>}>{(rows) => <ul className="space-y-3">{rows.map((row) => <li key={row.id} className="flex flex-wrap items-center justify-between gap-2"><span><span className="font-semibold">{say(LETTER_LABELS[row.type])}</span><span className="block text-sm text-ink-soft">{formatDay(row.createdAt)}{row.recipient && `, ${row.recipient}`}</span></span><Link href={`/patients/${patientId}/letters/${row.id}`} className="font-semibold text-brand hover:underline">{say("Open and print")}</Link></li>)}</ul>}</QueryView></Panel>;
}

const caseSchema = Yup.object({ locationId: chosen("Location"), labName: required("Laboratory", 120), item: required("Work", 150), teeth: optional("Teeth", 80), shade: optional("Shade", 30), sentOn: chosen("Sent date"), notes: optional("Notes", 500) });

function LabWorkPanel({ patientId, canEdit }: PartProps) {
  const { locationId, locations, timezone } = useActiveLocation();
  const [isAdding, setIsAdding] = useState(false);
  const query = useRecords(patientId, "lab-cases");
  return (
    <Panel title="Dental lab work" flush className="xl:col-span-2" actions={canEdit && <Button size="sm" variant="secondary" onClick={() => setIsAdding(true)}>Send to a dental lab</Button>}>
      <QueryView query={query} isEmpty={(rows) => !rows.length} empty={<div className="p-5"><Nothing>No work at a dental lab.</Nothing></div>}>{(rows) => <LabCaseTable rows={rows} />}</QueryView>
      {isAdding && (
        <FormDialog title="Send to a dental lab" initialValues={{ locationId: locationId ?? "", labName: "", item: "", teeth: "", shade: "", sentOn: localDay(new Date(), timezone), dueOn: "", notes: "" }} schema={caseSchema} save={(values) => addRecord({ patientId, kind: "lab-cases", ...values })} refresh={[KEYS.records, KEYS.labCases]} success="Lab work recorded" submitLabel="Save lab work" onClose={() => setIsAdding(false)}>
          {() => <><div className="grid gap-4 sm:grid-cols-2"><TextField name="item" label="Work" required placeholder="Porcelain crown" /><TextField name="labName" label="Laboratory" required /><TextField name="teeth" label="Teeth" placeholder="36" /><TextField name="shade" label="Shade" placeholder="A2" /><TextField name="sentOn" label="Sent date" type="date" required /><TextField name="dueOn" label="Due date" type="date" /><SelectField name="locationId" label="Location" required placeholder="Choose a location" options={locations.map((item) => ({ value: item.id, label: item.name }))} /></div><TextareaField name="notes" label="Notes" rows={2} /></>}
        </FormDialog>
      )}
    </Panel>
  );
}
