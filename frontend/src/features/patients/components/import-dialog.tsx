"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { controlClass } from "@/components/ui/control";
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { KEYS } from "@/constants/query-keys";
import { useActiveLocation, usePermissions } from "@/features/auth/hooks";
import { useSave } from "@/hooks/use-save";
import { useText } from "@/i18n/use-text";
import type { Permission } from "@/types/api";
import { cn } from "@/utils/cn";
import { importRows, type ImportKind } from "../service";

const COLUMNS: Record<ImportKind, string> = {
  patients: "firstName,lastName,dateOfBirth,gender,phone,email,address,city,bloodGroup,emergencyName,emergencyPhone,emergencyRelation,guardianName,guardianPhone,guardianRelation,externalId,notes",
  visits: "patient,date,doctorEmail,reason,notes,diagnosisCode,diagnosis,visitId",
  documents: "patient,fileName,category,date",
};
const HELP: Record<ImportKind, string> = {
  patients: "Use a CSV file from Excel or your old system. The first row holds the column names. The first five are required.",
  visits: "Import the patients first. In the patient column write the patient number or the ID from your old system. The first four are required.",
  documents: "Import the patients first. Write one row for each file, then choose up to 20 of those files. The first two are required. Category can be Document, Photo, X-ray, Insurance card, Identity, Referral or Result.",
};
const KINDS: { value: ImportKind; label: string; needs?: Permission }[] = [{ value: "patients", label: "Patients" }, { value: "visits", label: "Old visits", needs: "settings.manage" }, { value: "documents", label: "Documents", needs: "settings.manage" }];

// Checks a file first, then adds the rows that are correct.
export function ImportDialog({ onClose }: { onClose: () => void }) {
  const { say } = useText();
  const { locationId, locations } = useActiveLocation();
  const { can } = usePermissions();
  const [kind, setKind] = useState<ImportKind>("patients");
  const [documents, setDocuments] = useState<File[]>([]);
  const [place, setPlace] = useState(locationId ?? "");
  const [file, setFile] = useState<File | null>(null);
  const check = useSave({ save: importRows, refresh: [] });
  const add = useSave({ save: importRows, refresh: [KEYS.patients, KEYS.encounters, KEYS.dashboard], success: "Records added" });
  const report = add.data ?? check.data;
  const run = (checkOnly: boolean): void => { if (file) (checkOnly ? check : add).mutate({ kind, file, documents, locationId: place, checkOnly }); };
  const kinds = KINDS.filter(({ needs }) => !needs || can(needs));
  const isReady = Boolean(file) && (kind === "documents" ? documents.length > 0 : Boolean(place));
  const restart = (): void => { check.reset(); add.reset(); };
  return (
    <Modal title="Add records from a file" onClose={onClose}>
      {kinds.length > 1 && <label className="mb-4 block text-sm font-semibold sm:w-60">{say("What is in the file")}<Select value={kind} onChange={(event) => { setKind(event.target.value as ImportKind); restart(); }} options={kinds} className="mt-1.5 font-normal" /></label>}
      <p className="text-ink-soft">{say(HELP[kind])}</p>
      <p dir="ltr" className="my-3 rounded-control bg-canvas px-3 py-2 text-sm break-words select-all">{COLUMNS[kind]}</p>
      <a download={`${kind}-template.csv`} href={`data:text/csv;charset=utf-8,${encodeURIComponent(`${COLUMNS[kind]}\n`)}`} className="text-sm font-semibold text-brand hover:underline">{say("Download an empty file")}</a>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {kind === "documents" ? <label className="text-sm font-semibold">{say("Documents")}<input type="file" multiple accept=".pdf,.png,.jpg,.jpeg" onChange={(event) => { setDocuments([...(event.target.files ?? [])]); restart(); }} className={cn(controlClass, "mt-1.5 h-10 py-1.5 font-normal")} /></label> : <label className="text-sm font-semibold">{say("Home location")}<Select value={place} placeholder="Choose a location" onChange={(event) => { setPlace(event.target.value); restart(); }} options={locations.map((item) => ({ value: item.id, label: item.name }))} className="mt-1.5 font-normal" /></label>}
        <label className="text-sm font-semibold">{say("CSV file")}<input type="file" accept=".csv,text/csv" onChange={(event) => { setFile(event.target.files?.[0] ?? null); restart(); }} className={cn(controlClass, "mt-1.5 h-10 py-1.5 font-normal")} /></label>
      </div>
      {report && (
        <div role="status" className="mt-5 border-t border-line pt-4">
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">{[["Rows in the file", report.rows], [add.data ? "Added" : "Ready to add", report.ready], ["Already here", report.known], ["With problems", report.problemCount]].filter(([, value]) => value !== undefined).map(([label, value]) => <div key={label}><dt className="text-sm text-ink-soft">{say(String(label))}</dt><dd className="text-xl font-bold">{value}</dd></div>)}</dl>
          <ul className="mt-2 max-h-48 space-y-1 overflow-y-auto text-sm text-bad">{report.problems.map((problem) => <li key={problem.row}>{say("Row")} {problem.row}: {problem.message}</li>)}</ul>
        </div>
      )}
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>{add.data ? "Close" : "Go back"}</Button>
        {!add.data && (check.data?.ready ? <Button isLoading={add.isPending} onClick={() => run(false)}>{`Add ${check.data.ready} records`}</Button> : <Button disabled={!isReady} isLoading={check.isPending} onClick={() => run(true)}>Check file</Button>)}
      </div>
    </Modal>
  );
}
