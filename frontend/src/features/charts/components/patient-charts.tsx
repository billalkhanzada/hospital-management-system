"use client";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import * as Yup from "yup";
import { SelectField, TextField } from "@/components/forms/fields";
import { FormDialog } from "@/components/forms/form-dialog";
import { Button } from "@/components/ui/button";
import { LineChart, type ChartPoint } from "@/components/ui/line-chart";
import { Panel } from "@/components/ui/panel";
import { QueryView } from "@/components/ui/states";
import { toOptions } from "@/constants/labels";
import { KEYS } from "@/constants/query-keys";
import { usePermissions } from "@/features/auth/hooks";
import type { Vitals } from "@/features/encounters/types";
import { useText } from "@/i18n/use-text";
import { localDay } from "@/utils/format";
import { chosen } from "@/utils/validation";
import { useRecords } from "../hooks";
import { addRecord, fetchVitals, SCORE_LABELS } from "../service";
import { PerioPanel } from "./perio-panel";
import { TeethPanel } from "./teeth-panel";

type ChartsProps = { patientId: string; isArchived: boolean };
type Measure = { title: string; unit: string; names: string[]; read: (vitals: Vitals) => (number | null)[] };

const number = (value: string | number | null): number | null => (value === null ? null : Number(value));
const MEASURES: Measure[] = [
  { title: "Blood pressure", unit: "mmHg", names: ["Upper", "Lower"], read: (row) => [row.systolic, row.diastolic] }, { title: "Heart rate", unit: "/min", names: ["Heart rate"], read: (row) => [row.heartRate] },
  { title: "Weight", unit: "kg", names: ["Weight"], read: (row) => [number(row.weightKg)] }, { title: "Temperature", unit: "°C", names: ["Temperature"], read: (row) => [number(row.temperatureC)] },
  { title: "Oxygen", unit: "%", names: ["Oxygen"], read: (row) => [row.oxygenSaturation] }, { title: "Height", unit: "cm", names: ["Height"], read: (row) => [number(row.heightCm)] },
];

export function PatientCharts({ patientId, isArchived }: ChartsProps) {
  const { can } = usePermissions();
  const canEdit = can("encounters.update") && !isArchived;
  return <div className="space-y-5"><VitalsCharts patientId={patientId} /><ScoresPanel patientId={patientId} canEdit={canEdit} /><TeethPanel patientId={patientId} canEdit={canEdit} /><PerioPanel patientId={patientId} canEdit={canEdit} /></div>;
}

function VitalsCharts({ patientId }: { patientId: string }) {
  const { say } = useText();
  const query = useQuery({ queryKey: [KEYS.records, patientId, "vitals"], queryFn: () => fetchVitals(patientId) });
  return (
    <Panel title="Vitals over time">
      <QueryView query={query} isEmpty={(rows) => !rows.length} empty={<p className="text-ink-soft">{say("Vitals recorded during visits are drawn here.")}</p>}>
        {(rows) => (
          <div className="grid gap-x-8 gap-y-6 lg:grid-cols-2">
            {MEASURES.map((measure) => {
              const points: ChartPoint[] = rows.map((row) => ({ at: row.recordedAt, values: measure.read(row) })).filter((point) => point.values.some((value) => value !== null));
              return points.length ? <LineChart key={measure.title} {...measure} points={points} /> : null;
            })}
          </div>
        )}
      </QueryView>
    </Panel>
  );
}

const scoreSchema = Yup.object({ tool: chosen("Score"), measuredOn: chosen("Date"), score: Yup.string().trim().matches(/^\d{1,3}(\.\d)?$/, "Enter a number").required("Result is required").test("limit", "This is above the highest possible result", (value, context) => !value || Number(value) <= (context.parent.tool === "NPRS" ? 10 : 100)) });

function ScoresPanel({ patientId, canEdit }: { patientId: string; canEdit: boolean }) {
  const { say } = useText();
  const [isAdding, setIsAdding] = useState(false);
  const query = useRecords(patientId, "scores");
  const today = localDay(new Date(), Intl.DateTimeFormat().resolvedOptions().timeZone);
  return (
    <Panel title="Recovery scores" actions={canEdit && <Button size="sm" variant="secondary" onClick={() => setIsAdding(true)}>Add score</Button>}>
      <QueryView query={query} isEmpty={(rows) => !rows.length} empty={<p className="text-ink-soft">{say("No scores yet. A lower score is better.")}</p>}>
        {(rows) => (
          <div className="grid gap-x-8 gap-y-6 lg:grid-cols-2">
            {Object.entries(SCORE_LABELS).map(([tool, label]) => {
              const points = rows.filter((row) => row.tool === tool).toSorted((a, b) => a.measuredOn.localeCompare(b.measuredOn)).map((row) => ({ at: row.measuredOn, values: [Number(row.score)] }));
              return points.length ? <LineChart key={tool} title={label} unit="" names={[label]} points={points} min={0} max={tool === "NPRS" ? 10 : 100} /> : null;
            })}
          </div>
        )}
      </QueryView>
      {isAdding && (
        <FormDialog title="Add score" width="sm" initialValues={{ tool: "", score: "", measuredOn: today }} schema={scoreSchema} save={({ score, ...values }) => addRecord({ patientId, kind: "scores", ...values, score: Number(score) })} refresh={[KEYS.records]} success="Score added" submitLabel="Add score" onClose={() => setIsAdding(false)}>
          {() => <><SelectField name="tool" label="Score" required placeholder="Choose" options={toOptions(SCORE_LABELS)} /><TextField name="score" label="Result" inputMode="decimal" required /><TextField name="measuredOn" label="Date" type="date" required max={today} /></>}
        </FormDialog>
      )}
    </Panel>
  );
}
