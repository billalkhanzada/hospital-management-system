"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Panel } from "@/components/ui/panel";
import { QueryView } from "@/components/ui/states";
import { KEYS } from "@/constants/query-keys";
import { JAWS } from "@/constants/teeth";
import { useSave } from "@/hooks/use-save";
import { useText } from "@/i18n/use-text";
import { cn } from "@/utils/cn";
import { formatDay } from "@/utils/format";
import { useRecords } from "../hooks";
import { addRecord, type Records } from "../service";

const SIDES = [["Cheek side", 0], ["Tongue side", 3]] as const;
// Depths of 4 mm and more need attention, so they are bold and red.
const isDeep = (depth: string | number): boolean => Number(depth) >= 4;

export function PerioPanel({ patientId, canEdit }: { patientId: string; canEdit: boolean }) {
  const { say } = useText();
  const [isAdding, setIsAdding] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const query = useRecords(patientId, "perio");
  return (
    <Panel title="Gum measurements" actions={canEdit && <Button size="sm" variant="secondary" onClick={() => setIsAdding(true)}>Measure gums</Button>}>
      <QueryView query={query} isEmpty={(rows) => !rows.length} empty={<p className="text-ink-soft">{say("No measurements yet.")}</p>}>
        {(rows) => {
          const exam = rows.find((row) => row.id === openId) ?? rows[0];
          return (
            <>
              {rows.length > 1 && <div className="mb-3 flex flex-wrap gap-2">{rows.map((row) => <Button key={row.id} size="sm" variant={row.id === exam?.id ? "primary" : "secondary"} aria-pressed={row.id === exam?.id} onClick={() => setOpenId(row.id)}>{formatDay(row.createdAt)}</Button>)}</div>}
              {exam && <Exam exam={exam} />}
            </>
          );
        }}
      </QueryView>
      {isAdding && <PerioDialog patientId={patientId} onClose={() => setIsAdding(false)} />}
    </Panel>
  );
}

function Exam({ exam }: { exam: Records["perio"] }) {
  const { say } = useText();
  const depths = Object.values(exam.readings).flat();
  return (
    <>
      <p className="mb-3 text-sm text-ink-soft">{formatDay(exam.createdAt)}. {say("Places of 4 mm or deeper")}: <strong className="text-ink">{depths.filter(isDeep).length} / {depths.length}</strong></p>
      <ul className="flex flex-wrap gap-2">
        {Object.entries(exam.readings).map(([tooth, values]) => <li key={tooth} className="rounded-control border border-line px-3 py-1.5 text-center text-sm"><strong className="block">{tooth}</strong>{SIDES.map(([label, start]) => <span key={label} title={say(label)} className="block tabular-nums">{values.slice(start, start + 3).map((depth, index) => <span key={index} className={cn("mx-0.5", isDeep(depth) && "font-bold text-bad")}>{depth}</span>)}</span>)}</li>)}
      </ul>
      {exam.note && <p className="mt-3 text-sm">{exam.note}</p>}
    </>
  );
}

// Six depths for each tooth. Teeth left empty are not saved.
function PerioDialog({ patientId, onClose }: { patientId: string; onClose: () => void }) {
  const { say } = useText();
  const [readings, setReadings] = useState<Record<string, string[]>>({});
  const save = useSave({ save: addRecord, refresh: [KEYS.records], success: "Measurements saved" });
  const started = Object.entries(readings).filter(([, values]) => values.some(Boolean));
  const incomplete = started.filter(([, values]) => values.some((value) => !/^(\d|1[0-5])$/.test(value))).map(([tooth]) => tooth);
  const change = (tooth: string, place: number, value: string): void => setReadings((current) => ({ ...current, [tooth]: (current[tooth] ?? Array<string>(6).fill("")).map((old, index) => (index === place ? value.trim() : old)) }));
  const submit = (): void => save.mutate({ patientId, kind: "perio", readings: Object.fromEntries(started.map(([tooth, values]) => [tooth, values.map(Number)])) }, { onSuccess: onClose });
  return (
    <Modal title="Measure gums" onClose={onClose} width="lg">
      <p className="mb-4 text-sm text-ink-soft">{say("Depth in millimetres, three places on the cheek side and three on the tongue side.")}</p>
      {JAWS.map(([jaw, teeth]) => (
        <fieldset key={jaw} dir="ltr" className="mb-5 overflow-x-auto pb-2">
          <legend className="mb-1 text-sm font-bold">{say(jaw)}</legend>
          <div className="flex w-max gap-2">
            {teeth.map((tooth) => (
              <div key={tooth} role="group" aria-label={`Tooth ${tooth}`} className="text-center">
                <span className="text-xs font-semibold">{tooth}</span>
                {SIDES.map(([label, start]) => <span key={label} className="mt-1 flex">{[0, 1, 2].map((offset) => { const place = start + offset; const value = readings[tooth]?.[place] ?? ""; return <input key={place} type="text" inputMode="numeric" maxLength={2} aria-label={`Tooth ${tooth}, ${label.toLowerCase()} ${offset + 1}`} value={value} onChange={(event) => change(tooth, place, event.target.value)} className={cn("h-8 w-7 border border-line-strong/70 text-center text-sm", isDeep(value) && "font-bold text-bad")} />; })}</span>)}
              </div>
            ))}
          </div>
        </fieldset>
      ))}
      {incomplete.length > 0 && <p role="status" className="mb-3 text-sm text-bad">{say("Fill all six places with 0 to 15 for tooth")} {incomplete.join(", ")}</p>}
      <div className="flex justify-end gap-2"><Button variant="secondary" onClick={onClose}>Go back</Button><Button disabled={!started.length || incomplete.length > 0} isLoading={save.isPending} onClick={submit}>Save measurements</Button></div>
    </Modal>
  );
}
