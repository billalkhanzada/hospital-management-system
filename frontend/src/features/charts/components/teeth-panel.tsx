"use client";
import { useState } from "react";
import * as Yup from "yup";
import { SelectField, TextField } from "@/components/forms/fields";
import { FormDialog } from "@/components/forms/form-dialog";
import { Badge, type Tone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { QueryView } from "@/components/ui/states";
import { toOptions } from "@/constants/labels";
import { KEYS } from "@/constants/query-keys";
import { JAWS } from "@/constants/teeth";
import { useSave } from "@/hooks/use-save";
import { useText } from "@/i18n/use-text";
import { cn } from "@/utils/cn";
import { formatDay } from "@/utils/format";
import { chosen, optional, required } from "@/utils/validation";
import { useRecords } from "../hooks";
import { addRecord, setTooth, TOOTH_LABELS, type Records, type ToothStatus } from "../service";

const TONES: Record<ToothStatus, Tone> = { EXISTING: "neutral", PLANNED: "warn", DONE: "good" };
const COLORS: Record<ToothStatus, string> = { EXISTING: "bg-ink-soft text-surface border-ink-soft", PLANNED: "bg-warn-tint text-warn border-warn", DONE: "bg-good-tint text-good border-good" };
const SURFACES = ["Mesial", "Distal", "Buccal", "Lingual", "Occlusal", "Root", "Whole tooth"].map((value) => ({ value, label: value }));
const FINDINGS = ["Caries", "Filling", "Crown", "Root canal", "Missing", "Extraction", "Implant", "Bridge", "Fracture"];
const schema = Yup.object({ finding: required("Finding", 120), status: chosen("Status"), note: optional("Note", 255) });

// Every tooth with its latest finding. Choose a tooth to see or add records.
export function TeethPanel({ patientId, canEdit }: { patientId: string; canEdit: boolean }) {
  const { say } = useText();
  const [tooth, setChosenTooth] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const query = useRecords(patientId, "teeth");
  const finish = useSave({ save: setTooth, refresh: [KEYS.records], success: "Tooth updated" });
  return (
    <Panel title="Tooth chart" actions={canEdit && tooth && <Button size="sm" variant="secondary" onClick={() => setIsAdding(true)}>{`Add finding for tooth ${tooth}`}</Button>}>
      <QueryView query={query}>
        {(rows) => {
          const latest = new Map<string, Records["teeth"]>();
          for (const row of rows.toSorted((a, b) => a.createdAt.localeCompare(b.createdAt))) latest.set(row.tooth, row);
          const shown = tooth ? rows.filter((row) => row.tooth === tooth) : rows;
          return (
            <>
              <div dir="ltr" className="space-y-1.5 overflow-x-auto pb-2">
                {JAWS.map(([jaw, teeth]) => (
                  <div key={jaw} role="group" aria-label={say(jaw)} className="flex w-max gap-1">
                    {teeth.map((item, index) => { const status = latest.get(item)?.status; return <button key={item} type="button" aria-pressed={tooth === item} aria-label={`Tooth ${item}${status ? `, ${TOOTH_LABELS[status].toLowerCase()}: ${latest.get(item)?.finding ?? ""}` : ""}`} onClick={() => setChosenTooth(tooth === item ? null : item)} className={cn("h-11 w-9 border text-sm font-semibold", jaw === "Upper teeth" ? "rounded-t rounded-b-xl" : "rounded-t-xl rounded-b", index === 8 && "ms-2", status ? COLORS[status] : "border-line-strong/70 hover:bg-canvas", tooth === item && "outline-2 outline-offset-1 outline-brand")}>{item}</button>; })}
                  </div>
                ))}
              </div>
              <p className="mb-4 flex flex-wrap gap-2 text-sm">{(Object.keys(TOOTH_LABELS) as ToothStatus[]).map((status) => <Badge key={status} tone={TONES[status]}>{TOOTH_LABELS[status]}</Badge>)}{canEdit && !tooth && <span className="text-ink-soft">{say("Choose a tooth to add a finding.")}</span>}</p>
              {shown.length ? (
                <ul className="divide-y divide-line">
                  {shown.map((row) => (
                    <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                      <span><strong>{row.tooth}</strong> {row.finding}{row.surface && `, ${row.surface.toLowerCase()}`}<span className="block text-sm text-ink-soft">{formatDay(row.createdAt)}{row.note && `, ${row.note}`}</span></span>
                      <span className="flex items-center gap-2"><Badge tone={TONES[row.status]}>{TOOTH_LABELS[row.status]}</Badge>{canEdit && row.status === "PLANNED" && <Button size="sm" variant="secondary" disabled={finish.isPending} aria-label={`Mark ${row.finding} on tooth ${row.tooth} done`} onClick={() => finish.mutate({ patientId, id: row.id, status: "DONE" })}>Mark done</Button>}</span>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-ink-soft">{say("Nothing recorded.")}</p>}
            </>
          );
        }}
      </QueryView>
      {isAdding && tooth && (
        <FormDialog title={`Tooth ${tooth}`} width="sm" initialValues={{ finding: "", surface: "", status: "PLANNED", note: "" }} schema={schema} save={(values) => addRecord({ patientId, kind: "teeth", tooth, ...values })} refresh={[KEYS.records]} success="Finding added" submitLabel="Add finding" onClose={() => setIsAdding(false)}>
          {() => <><TextField name="finding" label="Finding" required list="tooth-findings" /><datalist id="tooth-findings">{FINDINGS.map((item) => <option key={item} value={item} />)}</datalist><SelectField name="surface" label="Surface" placeholder="Not given" options={SURFACES} /><SelectField name="status" label="Status" required options={toOptions(TOOTH_LABELS)} /><TextField name="note" label="Note" /></>}
        </FormDialog>
      )}
    </Panel>
  );
}
