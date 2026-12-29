"use client";
import { useQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { EmptyState, QueryView } from "@/components/ui/states";
import { KEYS } from "@/constants/query-keys";
import { CATEGORY_LABELS } from "@/features/patients/types";
import { useSave } from "@/hooks/use-save";
import { useText } from "@/i18n/use-text";
import { formatDay, formatFileSize } from "@/utils/format";
import { downloadPortalDocument, fetchPortalDocuments } from "../service";

// Files in the patient's own record. Results appear after a doctor has reviewed them.
export function PortalDocuments({ patientId }: { patientId: string }) {
  const { say } = useText();
  const query = useQuery({ queryKey: [KEYS.portal, "documents"], queryFn: fetchPortalDocuments });
  const download = useSave({ save: downloadPortalDocument, refresh: [] });
  return (
    <Panel title="Documents">
      <QueryView query={query} isEmpty={(data) => !data.some((item) => item.patientId === patientId)} empty={<EmptyState title="No documents yet">Files from your forms and reviewed results appear here.</EmptyState>}>
        {(data) => (
          <ul className="divide-y divide-line">
            {data.filter((item) => item.patientId === patientId).map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0"><p className="font-semibold break-all">{item.fileName} {item.category !== "DOCUMENT" && <Badge tone="brand">{CATEGORY_LABELS[item.category]}</Badge>}</p><p className="text-sm text-ink-soft">{formatFileSize(item.size)}, {say("added")} {formatDay(item.createdAt)}</p></div>
                <Button variant="secondary" size="sm" aria-label={`Download ${item.fileName}`} disabled={download.isPending} onClick={() => download.mutate(item)}>Download</Button>
              </li>
            ))}
          </ul>
        )}
      </QueryView>
    </Panel>
  );
}
