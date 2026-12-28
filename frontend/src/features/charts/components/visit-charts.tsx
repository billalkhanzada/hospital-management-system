"use client";
import { useRouter } from "next/navigation";
import { useState, type PointerEvent } from "react";
import * as Yup from "yup";
import { SelectField, TextareaField, TextField } from "@/components/forms/fields";
import { FormDialog } from "@/components/forms/form-dialog";
import { Button } from "@/components/ui/button";
import { controlClass } from "@/components/ui/control";
import { Modal } from "@/components/ui/modal";
import { Panel } from "@/components/ui/panel";
import { QueryView } from "@/components/ui/states";
import { Select } from "@/components/ui/select";
import { toOptions } from "@/constants/labels";
import { KEYS } from "@/constants/query-keys";
import { useCurrentUser } from "@/features/auth/hooks";
import type { Encounter } from "@/features/encounters/types";
import { useSave } from "@/hooks/use-save";
import { useText } from "@/i18n/use-text";
import { cn } from "@/utils/cn";
import { chosen, optional, required } from "@/utils/validation";
import { useRecords } from "../hooks";
import { addRecord, LETTER_LABELS, type BodyMark } from "../service";

type PanelProps = { encounter: Encounter; canEdit: boolean };
const VIEWS = ["front", "back"] as const;
const VIEW_LABELS = { front: "Front", back: "Back" } as const;
// Places for people who cannot point at the drawing.
const AREAS = { "50,8": "Head", "50,20": "Neck", "35,26": "Shoulder, left side of the picture", "65,26": "Shoulder, right side of the picture", "50,34": "Chest or upper back", "50,48": "Belly or lower back", "24,46": "Arm, left side of the picture", "76,46": "Arm, right side of the picture", "42,74": "Leg, left side of the picture", "58,74": "Leg, right side of the picture" } as const;

function Figure({ marks, view, onMark }: { marks: BodyMark[]; view: BodyMark["view"]; onMark?: (x: number, y: number) => void }) {
  const { say } = useText();
  const press = (event: PointerEvent<SVGSVGElement>): void => { const box = event.currentTarget.getBoundingClientRect(); onMark?.(Math.round(((event.clientX - box.left) / box.width) * 1000) / 10, Math.round(((event.clientY - box.top) / box.height) * 1000) / 10); };
  return (
    <figure className="text-center">
      <svg viewBox="0 0 100 200" role="img" aria-label={`${say("Body")}, ${say(VIEW_LABELS[view]).toLowerCase()}`} onPointerDown={onMark && press} className={cn("mx-auto h-72 rounded-control border border-line bg-canvas", onMark && "cursor-crosshair")}>
        <path d="M50 6c7 0 11 5 11 12s-3 11-6 13v6c9 2 18 4 20 12l6 32 4 24c1 4-5 5-6 1l-7-26-6-20v38l-4 44-1 42c0 5-9 5-9 0l-1-46-1-28-1 28-1 46c0 5-9 5-9 0l-1-42-4-44V60l-6 20-7 26c-1 4-7 3-6-1l4-24 6-32c2-8 11-10 20-12v-6c-3-2-6-6-6-13S43 6 50 6Z" className="fill-surface stroke-line-strong" strokeWidth={0.8} />
        {view === "back" && <path d="M50 42v56" className="stroke-line-strong" strokeWidth={0.6} strokeDasharray="2 2" />}
        {marks.map((mark, index) => mark.view === view && <g key={index}><circle cx={mark.x} cy={mark.y * 2} r={5} className="fill-bad" /><text x={mark.x} y={mark.y * 2 + 2.2} textAnchor="middle" className="fill-white text-[6.5px] font-bold">{index + 1}</text></g>)}
      </svg>
      <figcaption className="mt-1 text-sm text-ink-soft">{say(VIEW_LABELS[view])}</figcaption>
    </figure>
  );
}

const MarkList = ({ marks }: { marks: BodyMark[] }) => <ol className="mt-3 list-inside list-decimal text-sm">{marks.map((mark, index) => <li key={index}>{mark.label}</li>)}</ol>;

export function BodyChartPanel({ encounter, canEdit }: PanelProps) {
  const { say } = useText();
  const [isAdding, setIsAdding] = useState(false);
  const query = useRecords(encounter.patient.id, "body-charts");
  return (
    <Panel title="Body chart" actions={canEdit && <Button size="sm" variant="secondary" onClick={() => setIsAdding(true)}>Mark the body</Button>}>
      <QueryView query={query} isEmpty={(rows) => !rows.some((row) => row.encounterId === encounter.id)} empty={<p className="text-ink-soft">{say("Nothing marked.")}</p>}>
        {(rows) => { const chart = rows.find((row) => row.encounterId === encounter.id); return chart && <><div className="grid grid-cols-2 gap-3">{VIEWS.map((view) => <Figure key={view} view={view} marks={chart.marks} />)}</div><MarkList marks={chart.marks} /></>; }}
      </QueryView>
      {isAdding && <BodyDialog encounter={encounter} onClose={() => setIsAdding(false)} />}
    </Panel>
  );
}

function BodyDialog({ encounter, onClose }: { encounter: Encounter; onClose: () => void }) {
  const { say } = useText();
  const [marks, setMarks] = useState<BodyMark[]>([]);
  const [view, setView] = useState<BodyMark["view"]>("front");
  const save = useSave({ save: addRecord, refresh: [KEYS.records], success: "Body chart saved" });
  const add = (x: number, y: number, place = view): void => setMarks((current) => [...current, { view: place, x, y, label: "" }]);
  const isReady = marks.length > 0 && marks.every((mark) => mark.label.trim());
  return (
    <Modal title="Mark the body" onClose={onClose} width="lg">
      <p className="mb-4 text-sm text-ink-soft">{say("Click a place on the drawing, or choose one from the list. Then describe it.")}</p>
      <div className="grid gap-6 sm:grid-cols-2">
        <div className="grid grid-cols-2 gap-3">{VIEWS.map((side) => <Figure key={side} view={side} marks={marks} onMark={(x, y) => add(x, y, side)} />)}</div>
        <div>
          <div className="flex gap-2"><Select aria-label="Side" value={view} onChange={(event) => setView(event.target.value as BodyMark["view"])} options={toOptions(VIEW_LABELS)} className="w-28" /><Select aria-label="Add a place" value="" placeholder="Add a place" options={toOptions(AREAS)} onChange={(event) => { const [x, y] = event.target.value.split(",").map(Number); if (x && y) add(x, y); }} className="grow" /></div>
          <ol className="mt-4 space-y-2">{marks.map((mark, index) => <li key={index} className="flex items-center gap-2"><span className="w-5 text-sm font-bold">{index + 1}</span><input aria-label={`${say("Describe place")} ${index + 1}`} placeholder={say("Sharp pain")} maxLength={120} value={mark.label} onChange={(event) => setMarks((current) => current.map((item, place) => (place === index ? { ...item, label: event.target.value } : item)))} className={cn(controlClass, "h-10")} /><Button size="sm" variant="quiet" aria-label={`Remove place ${index + 1}`} onClick={() => setMarks((current) => current.filter((_, place) => place !== index))}>Remove</Button></li>)}</ol>
        </div>
      </div>
      <div className="mt-6 flex justify-end gap-2"><Button variant="secondary" onClick={onClose}>Go back</Button><Button disabled={!isReady} isLoading={save.isPending} onClick={() => save.mutate({ patientId: encounter.patient.id, kind: "body-charts", encounterId: encounter.id, marks }, { onSuccess: onClose })}>Save body chart</Button></div>
    </Modal>
  );
}

const letterSchema = Yup.object({ type: chosen("Type"), recipient: optional("Addressed to", 190), body: required("Text", 10_000), restTo: Yup.string().test("order", "Must not be before the first day", (value, context) => !value || !context.parent.restFrom || value >= String(context.parent.restFrom)) });

// Only the doctor of the clinic can write letters, so the button follows that.
export function LetterButton({ encounter }: { encounter: Encounter }) {
  const router = useRouter();
  const { doctorId } = useCurrentUser();
  const [isWriting, setIsWriting] = useState(false);
  const patientId = encounter.patient.id;
  if (!doctorId) return null;
  return (
    <>
      <Button variant="secondary" onClick={() => setIsWriting(true)}>Write a letter</Button>
      {isWriting && (
        <FormDialog
          title="Write a letter" initialValues={{ type: "CERTIFICATE", recipient: "", body: "", restFrom: "", restTo: "" }} schema={letterSchema} refresh={[KEYS.records]} success="Letter saved" submitLabel="Save and open" onClose={() => setIsWriting(false)}
          save={async (values) => { const { id } = (await addRecord({ patientId, kind: "letters", encounterId: encounter.id, ...values })); router.push(`/patients/${patientId}/letters/${id}`); }}
        >
          {(form) => <><SelectField name="type" label="Type" required options={toOptions(LETTER_LABELS)} />{form.values.type !== "CERTIFICATE" && <TextField name="recipient" label="Addressed to" />}<TextareaField name="body" label="Text" required rows={8} />{form.values.type === "CERTIFICATE" && <div className="grid gap-4 sm:grid-cols-2"><TextField name="restFrom" label="Rest from" type="date" /><TextField name="restTo" label="Rest until" type="date" /></div>}</>}
        </FormDialog>
      )}
    </>
  );
}
