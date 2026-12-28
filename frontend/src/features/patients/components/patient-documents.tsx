"use client";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { controlClass } from "@/components/ui/control";
import { FileUpload } from "@/components/ui/file-upload";
import { Modal } from "@/components/ui/modal";
import { Panel } from "@/components/ui/panel";
import { Select } from "@/components/ui/select";
import { EmptyState, QueryView, Skeleton } from "@/components/ui/states";
import { toOptions } from "@/constants/labels";
import { KEYS } from "@/constants/query-keys";
import { useSave } from "@/hooks/use-save";
import { useText } from "@/i18n/use-text";
import { cn } from "@/utils/cn";
import { formatDay, formatFileSize } from "@/utils/format";
import { archiveDocument, downloadDocument, fetchDocuments, fetchPicture, uploadDocument } from "../service";
import { CATEGORY_LABELS, type PatientDocument } from "../types";

const EMPTY = { category: "DOCUMENT", bodyArea: "", takenOn: "" };
const isPicture = (document: PatientDocument): boolean => document.mimeType.startsWith("image/");
const dayOf = (document: PatientDocument): string => document.takenOn ?? document.createdAt;

// Files, clinical photos and X-rays. Two pictures can be compared side by side.
export function PatientDocuments({ patientId, isArchived }: { patientId: string; isArchived: boolean }) {
  const { say } = useText();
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
                  <div className="min-w-0"><p className="font-semibold break-all">{document.fileName} {document.category !== "DOCUMENT" && <Badge tone="brand">{CATEGORY_LABELS[document.category]}</Badge>}</p><p className="text-sm text-ink-soft">{[document.bodyArea, document.takenOn && `${say("taken")} ${formatDay(document.takenOn)}`, formatFileSize(document.size), `${say("added")} ${formatDay(document.createdAt)}`].filter(Boolean).join(", ")}</p></div>
                </div>
                <div className="flex gap-2">{isPicture(document) && <Button variant="secondary" size="sm" aria-label={`View ${document.fileName}`} onClick={() => setOpened([document])}>View</Button>}<Button variant="secondary" size="sm" disabled={download.isPending} onClick={() => download.mutate(document)}>Download</Button><Button variant="quiet" size="sm" onClick={() => setRemoving(document)}>Archive</Button></div>
              </li>
            ))}
          </ul>
        )}
      </QueryView>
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

// Shows one private picture and frees its memory when it closes.
function Picture({ patientId, document }: { patientId: string; document: PatientDocument }) {
  const { say } = useText();
  const [url, setUrl] = useState<string | null>(null);
  const [hasFailed, setHasFailed] = useState(false);
  useEffect(() => {
    let current: string | null = null;
    let isOpen = true;
    fetchPicture(patientId, document.id).then((blob) => { if (!isOpen) return; current = URL.createObjectURL(blob); setUrl(current); }).catch(() => { if (isOpen) setHasFailed(true); });
    return () => { isOpen = false; if (current) URL.revokeObjectURL(current); };
  }, [patientId, document.id]);
  return (
    <figure>
      {hasFailed ? <p role="alert" className="text-bad">{say("The picture could not be loaded.")}</p> : url
        // eslint-disable-next-line @next/next/no-img-element -- a private picture held in memory
        ? <img src={url} alt={[CATEGORY_LABELS[document.category], document.bodyArea].filter(Boolean).join(", ")} className="max-h-[65dvh] w-full rounded-control bg-ink object-contain" /> : <Skeleton className="h-72" />}
      <figcaption className="mt-2 text-sm"><strong>{formatDay(dayOf(document))}</strong>{document.bodyArea && `, ${document.bodyArea}`}</figcaption>
    </figure>
  );
}
