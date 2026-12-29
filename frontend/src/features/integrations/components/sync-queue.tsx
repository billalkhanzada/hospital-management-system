"use client";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Modal } from "@/components/ui/modal";
import { Pagination } from "@/components/ui/pagination";
import { Select } from "@/components/ui/select";
import { EmptyState, QueryView } from "@/components/ui/states";
import { toOptions } from "@/constants/labels";
import { KEYS } from "@/constants/query-keys";
import { useActiveLocation } from "@/features/auth/hooks";
import { useText } from "@/i18n/use-text";
import { formatDateTime } from "@/utils/format";
import { fetchSyncItems, RECORD_LABELS, SYNC_LABELS, SYNC_TONES, type Integration, type SyncItem } from "../service";

// Shows every record that was sent, waits or failed, with the reason.
export function SyncQueue({ integration, onClose }: { integration: Integration; onClose: () => void }) {
  const { say } = useText();
  const { timezone } = useActiveLocation();
  const [status, setStatus] = useState(integration.failed ? "FAILED" : "");
  const [page, setPage] = useState(1);
  const params = { integrationId: integration.id, status, page };
  const query = useQuery({ queryKey: [KEYS.integrations, "queue", params], queryFn: () => fetchSyncItems(params) });
  const columns: Column<SyncItem>[] = [
    { label: "Record", hideLabelOnMobile: true, render: (row) => <><span className="font-semibold">{say(RECORD_LABELS[row.resourceType] ?? row.resourceType)}</span> <span className="block text-xs break-all text-ink-faint" dir="ltr">{row.resourceId}</span></> },
    { label: "Status", render: (row) => <Badge tone={SYNC_TONES[row.status]}>{SYNC_LABELS[row.status]}</Badge> },
    { label: "Last try", render: (row) => formatDateTime(row.sentAt && row.status === "SENT" ? row.sentAt : row.updatedAt, timezone) },
    { label: "Problem", render: (row) => (row.error ? say(row.error) : "-") },
  ];
  return (
    <Modal title={`${say("Sent records")}: ${integration.displayName}`} onClose={onClose} width="lg">
      <Select aria-label="Status" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }} options={toOptions(SYNC_LABELS)} placeholder="Any status" className="mb-4 w-44" />
      <QueryView query={query} isEmpty={(data) => !data.items.length} empty={<EmptyState title="Nothing here">Changed patients, appointments and signed visits appear here.</EmptyState>}>
        {(data) => <><DataTable caption="Sent records" rows={data.items} columns={columns} rowKey={(row) => row.id} /><Pagination data={data} onPage={setPage} /></>}
      </QueryView>
    </Modal>
  );
}
