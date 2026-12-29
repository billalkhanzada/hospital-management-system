"use client";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { controlClass } from "@/components/ui/control";
import { FileUpload } from "@/components/ui/file-upload";
import { Modal } from "@/components/ui/modal";
import { Panel } from "@/components/ui/panel";
import { Select } from "@/components/ui/select";
import { EmptyState, QueryView } from "@/components/ui/states";
import { toOptions } from "@/constants/labels";
import { KEYS } from "@/constants/query-keys";
import { usePermissions } from "@/features/auth/hooks";
import { useSave } from "@/hooks/use-save";
import { useText } from "@/i18n/use-text";
import { cn } from "@/utils/cn";
import { formatDay, formatFileSize } from "@/utils/format";
import { archiveDocument, downloadDocument, fetchDocuments, uploadDocument } from "../service";
import { CATEGORY_LABELS, type PatientDocument } from "../types";
import { DETAIL_FIELDS, DocumentDetails } from "./document-details";
import { dayOf, Picture } from "./picture";

const EMPTY = { category: "DOCUMENT", bodyArea: "", takenOn: "" };
const isPicture = (document: PatientDocument): boolean => document.mimeType.startsWith("image/");

// Files, clinical photos and X-rays. Two pictures can be compared side by side.
export function PatientDocuments({ patientId, isArchived }: { patientId: string; isArchived: boolean }) {
  const { say } = useText();
  const { can } = usePermissions();
  const [reading, setReading] = useState<PatientDocument | null>(null);
  const [details, setDetails] = useState(EMPTY);
  const [removing, setRemoving] = useState<PatientDocument | null>(null);
  const [opened, setOpened] = useState<PatientDocument[] | null>(null);
  const [picked, setPicked] = useState<PatientDocument[]>([]);
  const query = useQuery({ queryKey: [KEYS.patients, patientId, "documents"], queryFn: () => fetchDocuments(patientId) });
  const upload = useSave({ save: uploadDocument, refresh: [KEYS.patients], success: "Document uploaded" });
  const download = useSave({ save: (document: PatientDocument) => downloadDocument(patientId, document), refresh: [] });
  const archive = useSave({ save: archiveDocument, refresh: [KEYS.patients], success: "Document archived" });
  const toggle = (document: PatientDocument): void => setPicked((current) => (current.some((item) => item.id === document.id) ? current.filter((item) => item.id !== document.id) : [...current.slice(-1), document]));
  return (
    <Panel title="Documents" flush actions={picked.length > 0 && <Button size="sm" disabled={picked.length < 2} onClick={() => setOpened(picked.toSorted((a, b) => dayOf(a).localeCompare(dayOf(b))))}>{picked.length < 2 ? "Choose one more picture" : "Compare pictures"}</Button>}>
      {!isArchived && (
        <div className="space-y-3 border-b border-line p-4 sm:p-5">
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="text-sm font-semibold">{say("Kind")}<Select value={details.category} onChange={(event) => setDetails({ ...details, category: event.target.value })} options={toOptions(CATEGORY_LABELS)} className="mt-1.5 font-normal" /></label>
            {details.category !== "DOCUMENT" && <><label className="text-sm font-semibold">{say("Body area")}<input value={details.bodyArea} maxLength={80} onChange={(event) => setDetails({ ...details, bodyArea: event.target.value })} className={cn(controlClass, "mt-1.5 h-10 font-normal")} /></label><label className="text-sm font-semibold">{say("Date taken")}<input type="date" value={details.takenOn} onChange={(event) => setDetails({ ...details, takenOn: event.target.value })} className={cn(controlClass, "mt-1.5 h-10 font-normal")} /></label></>}
          </div>
          <FileUpload label="Choose a file or drop it here" isUploading={upload.isPending} onFile={(file) => upload.mutate({ patientId, file, ...details }, { onSuccess: () => setDetails(EMPTY) })} />
        </div>
      )}
      <QueryView query={query} isEmpty={(data) => !data.length} empty={<EmptyState title="No documents yet">Upload test results, scans or referral letters.</EmptyState>}>
        {(data) => (
          <ul className="divide-y divide-line">
            {data.map((document) => (
              <li key={document.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
                <div className="flex min-w-0 items-start gap-3">
                  {isPicture(document) && <input type="checkbox" aria-label={`Compare ${document.fileName}`} checked={picked.some((item) => item.id === document.id)} onChange={() => toggle(document)} className="mt-1 size-4.5 accent-brand" />}
                  <div className="min-w-0"><p className="font-semibold break-all">{document.fileName} {document.category !== "DOCUMENT" && <Badge tone="brand">{CATEGORY_LABELS[document.category]}</Badge>}</p><p className="text-sm text-ink-soft">{[document.bodyArea, document.takenOn && `${say("taken")} ${formatDay(document.takenOn)}`, formatFileSize(document.size), `${say("added")} ${formatDay(document.createdAt)}`].filter(Boolean).join(", ")}</p>{document.details && <p className="text-sm">{(DETAIL_FIELDS[document.category] ?? []).filter(({ name }) => document.details?.[name]).map(({ name, label }) => `${say(label)}: ${document.details?.[name]}`).join(", ")}</p>}</div>
                </div>
                <div className="flex flex-wrap gap-2">{DETAIL_FIELDS[document.category] && can("patients.update") && !isArchived && <Button size="sm" aria-label={`Details of ${document.fileName}`} variant="secondary" onClick={() => setReading(document)}>{document.details ? "Change details" : "Fill in details"}</Button>}{isPicture(document) && <Button variant="secondary" size="sm" aria-label={`View ${document.fileName}`} onClick={() => setOpened([document])}>View</Button>}<Button variant="secondary" size="sm" disabled={download.isPending} onClick={() => download.mutate(document)}>Download</Button><Button variant="quiet" size="sm" onClick={() => setRemoving(document)}>Archive</Button></div>
              </li>
            ))}
          </ul>
        )}
      </QueryView>
      {reading && <DocumentDetails patientId={patientId} document={reading} onClose={() => setReading(null)} />}
      {opened && (
        <Modal title={opened.length > 1 ? "Before and after" : (opened[0]?.fileName ?? "")} onClose={() => setOpened(null)} width="lg">
          <div className={cn("grid gap-4", opened.length > 1 && "sm:grid-cols-2")}>{opened.map((document) => <Picture key={document.id} patientId={patientId} document={document} />)}</div>
        </Modal>
      )}
      {removing && (
        <ConfirmDialog title="Archive this document?" confirmLabel="Archive document" isLoading={archive.isPending} onClose={() => setRemoving(null)} onConfirm={() => archive.mutate({ patientId, id: removing.id }, { onSuccess: () => setRemoving(null) })}>
          {removing.fileName} will no longer appear in the patient&apos;s profile.
        </ConfirmDialog>
      )}
    </Panel>
  );
}
