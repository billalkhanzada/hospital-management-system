"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { controlClass } from "@/components/ui/control";
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { KEYS } from "@/constants/query-keys";
import { useActiveLocation } from "@/features/auth/hooks";
import { useSave } from "@/hooks/use-save";
import { useText } from "@/i18n/use-text";
import { cn } from "@/utils/cn";
import { importPatients } from "../service";

const COLUMNS = "firstName,lastName,dateOfBirth,gender,phone,email,address,city,bloodGroup,emergencyName,emergencyPhone,emergencyRelation,notes";

// Checks a patient list first, then adds the rows that are correct.
export function ImportDialog({ onClose }: { onClose: () => void }) {
  const { say } = useText();
  const { locationId, locations } = useActiveLocation();
  const [place, setPlace] = useState(locationId ?? "");
  const [file, setFile] = useState<File | null>(null);
  const check = useSave({ save: importPatients, refresh: [] });
  const add = useSave({ save: importPatients, refresh: [KEYS.patients, KEYS.dashboard], success: "Patients added" });
  const report = add.data ?? check.data;
  const run = (checkOnly: boolean): void => { if (file) (checkOnly ? check : add).mutate({ file, locationId: place, checkOnly }); };
  const restart = (): void => { check.reset(); add.reset(); };
  return (
    <Modal title="Add patients from a file" onClose={onClose}>
      <p className="text-ink-soft">{say("Use a CSV file from Excel or your old system. The first row holds the column names. The first five are required.")}</p>
      <p dir="ltr" className="my-3 rounded-control bg-canvas px-3 py-2 text-sm break-words select-all">{COLUMNS}</p>
      <a download="patients-template.csv" href={`data:text/csv;charset=utf-8,${encodeURIComponent(`${COLUMNS}\n`)}`} className="text-sm font-semibold text-brand hover:underline">{say("Download an empty file")}</a>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-semibold">{say("Home location")}<Select value={place} placeholder="Choose a location" onChange={(event) => { setPlace(event.target.value); restart(); }} options={locations.map((item) => ({ value: item.id, label: item.name }))} className="mt-1.5 font-normal" /></label>
        <label className="text-sm font-semibold">{say("CSV file")}<input type="file" accept=".csv,text/csv" onChange={(event) => { setFile(event.target.files?.[0] ?? null); restart(); }} className={cn(controlClass, "mt-1.5 h-10 py-1.5 font-normal")} /></label>
      </div>
      {report && (
        <div role="status" className="mt-5 border-t border-line pt-4">
          <p className="font-semibold">{report.ready} {say(add.data ? "patients added" : "patients ready to add")}{report.problems.length > 0 && `, ${report.problems.length} ${say("rows with problems")}`}</p>
          <ul className="mt-2 max-h-48 space-y-1 overflow-y-auto text-sm text-bad">{report.problems.map((problem) => <li key={problem.row}>{say("Row")} {problem.row}: {problem.message}</li>)}</ul>
        </div>
      )}
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>{add.data ? "Close" : "Go back"}</Button>
        {!add.data && (check.data?.ready ? <Button isLoading={add.isPending} onClick={() => run(false)}>{`Add ${check.data.ready} patients`}</Button> : <Button disabled={!file || !place} isLoading={check.isPending} onClick={() => run(true)}>Check file</Button>)}
      </div>
    </Modal>
  );
}
