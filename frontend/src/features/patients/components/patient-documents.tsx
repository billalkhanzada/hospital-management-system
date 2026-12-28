"use client";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { FileUpload } from "@/components/ui/file-upload";
import { Panel } from "@/components/ui/panel";
import { EmptyState, QueryView } from "@/components/ui/states";
import { KEYS } from "@/constants/query-keys";
import { useSave } from "@/hooks/use-save";
import { formatDay, formatFileSize } from "@/utils/format";
import { archiveDocument, downloadDocument, fetchDocuments, uploadDocument } from "../service";
import type { PatientDocument } from "../types";

export function PatientDocuments({ patientId, isArchived }: { patientId: string; isArchived: boolean }) {
  const [removing, setRemoving] = useState<PatientDocument | null>(null);
  const query = useQuery({ queryKey: [KEYS.patients, patientId, "documents"], queryFn: () => fetchDocuments(patientId) });
  const upload = useSave({ save: uploadDocument, refresh: [KEYS.patients], success: "Document uploaded" });
  const download = useSave({ save: (document: PatientDocument) => downloadDocument(patientId, document), refresh: [] });
  const archive = useSave({ save: archiveDocument, refresh: [KEYS.patients], success: "Document archived" });
  return (
    <Panel title="Documents" flush>
      {!isArchived && <div className="border-b border-line p-4 sm:p-5"><FileUpload label="Choose a file or drop it here" isUploading={upload.isPending} onFile={(file) => upload.mutate({ patientId, file })} /></div>}
      <QueryView query={query} isEmpty={(data) => !data.length} empty={<EmptyState title="No documents yet">Upload test results, scans or referral letters.</EmptyState>}>
        {(data) => (
          <ul className="divide-y divide-line">
            {data.map((document) => (
              <li key={document.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
                <div className="min-w-0"><p className="font-semibold break-all">{document.fileName}</p><p className="text-sm text-ink-soft">{formatFileSize(document.size)}, added {formatDay(document.createdAt)}</p></div>
                <div className="flex gap-2"><Button variant="secondary" size="sm" disabled={download.isPending} onClick={() => download.mutate(document)}>Download</Button><Button variant="quiet" size="sm" onClick={() => setRemoving(document)}>Archive</Button></div>
              </li>
            ))}
          </ul>
        )}
      </QueryView>
      {removing && (
        <ConfirmDialog title="Archive this document?" confirmLabel="Archive document" isLoading={archive.isPending} onClose={() => setRemoving(null)} onConfirm={() => archive.mutate({ patientId, id: removing.id }, { onSuccess: () => setRemoving(null) })}>
          {removing.fileName} will no longer appear in the patient&apos;s profile.
        </ConfirmDialog>
      )}
    </Panel>
  );
}
