"use client";
import { useText } from "@/i18n/use-text";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Pagination } from "@/components/ui/pagination";
import { PageHeader, Panel } from "@/components/ui/panel";
import { SearchField } from "@/components/ui/search-field";
import { Select } from "@/components/ui/select";
import { EmptyState, QueryView } from "@/components/ui/states";
import { toOptions } from "@/constants/labels";
import { KEYS } from "@/constants/query-keys";
import { useActiveLocation, usePermissions } from "@/features/auth/hooks";
import { useFilters } from "@/hooks/use-filters";
import type { PatientRef } from "@/types/api";
import { formatDay, fullName } from "@/utils/format";
import { fetchLabOrders, LAB_LABELS, LAB_TONES, type LabOrder } from "../service";
import { LabOrderDialog } from "./lab-order-form";

export function LabsScreen() {
  const { can } = usePermissions();
  const { locationId } = useActiveLocation();
  const [isOrdering, setIsOrdering] = useState(false);
  const { filters, setFilter, setPage } = useFilters({ search: "", status: "" });
  return (
    <>
      <PageHeader title="Lab orders" description="Results reach the patient portal after a doctor has reviewed them." actions={can("labs.manage") && <Button onClick={() => setIsOrdering(true)}>Order tests</Button>} />
      <div className="mb-4 grid gap-2 sm:flex">
        <SearchField label="Search by patient" onSearch={(search) => setFilter({ search })} className="sm:w-72" />
        <Select aria-label="Status" value={filters.status} onChange={(event) => setFilter({ status: event.target.value })} options={toOptions(LAB_LABELS)} placeholder="Any status" className="sm:w-44" />
      </div>
      <LabOrderList params={{ ...filters, locationId }} onPage={setPage} />
      {isOrdering && <LabOrderDialog onClose={() => setIsOrdering(false)} />}
    </>
  );
}

const COLUMNS: Column<LabOrder>[] = [
  { label: "Order", hideLabelOnMobile: true, render: (row) => <Link href={`/labs/${row.id}`} className="font-semibold text-brand hover:underline">{row.orderNumber}</Link> },
  { label: "Patient", render: (row) => fullName(row.patient) }, { label: "Tests", render: (row) => row.items.map((item) => item.name).join(", ") }, { label: "Ordered", render: (row) => formatDay(row.createdAt) },
  { label: "Status", render: (row) => <span className="flex flex-wrap gap-1.5"><Badge tone={LAB_TONES[row.status]}>{LAB_LABELS[row.status]}</Badge>{row.items.some((item) => item.flag && item.flag !== "NORMAL") && <Badge tone="bad">Outside range</Badge>}{row.status === "COMPLETED" && !row.reviewedAt && <Badge tone="warn">Not reviewed</Badge>}</span> },
];

function LabOrderList({ params, onPage }: { params: object; onPage: (page: number) => void }) {
  const query = useQuery({ queryKey: [KEYS.labs, params], queryFn: ({ signal }) => fetchLabOrders(params, signal) });
  return <Panel flush><QueryView query={query} isEmpty={(data) => !data.items.length} empty={<EmptyState title="No lab orders found" />}>{(data) => <><DataTable caption="Lab orders" rows={data.items} columns={COLUMNS} rowKey={(row) => row.id} /><Pagination data={data} onPage={onPage} /></>}</QueryView></Panel>;
}

type LabOrdersPanelProps = { patient: PatientRef; encounterId?: string; locationId?: string; canOrder: boolean };

// A short list for one patient or one visit.
export function LabOrdersPanel({ patient, encounterId, locationId, canOrder }: LabOrdersPanelProps) {
  const { say } = useText();
  const [isOrdering, setIsOrdering] = useState(false);
  const params = { patientId: patient.id, encounterId };
  const query = useQuery({ queryKey: [KEYS.labs, params], queryFn: ({ signal }) => fetchLabOrders(params, signal) });
  return (
    <Panel title="Lab orders" actions={canOrder && <Button size="sm" variant="secondary" onClick={() => setIsOrdering(true)}>Order tests</Button>}>
      <QueryView query={query} isEmpty={(data) => !data.items.length} empty={<p className="text-ink-soft">{say("No tests ordered.")}</p>}>
        {(data) => <ul className="space-y-3">{data.items.map((row) => <li key={row.id} className="flex flex-wrap items-center justify-between gap-2"><span><Link href={`/labs/${row.id}`} className="font-semibold text-brand hover:underline">{row.orderNumber}</Link> <span className="text-sm text-ink-soft">{formatDay(row.createdAt)}, {row.items.map((item) => item.name).join(", ")}</span></span><Badge tone={LAB_TONES[row.status]}>{LAB_LABELS[row.status]}</Badge></li>)}</ul>}
      </QueryView>
      {isOrdering && <LabOrderDialog patient={patient} encounterId={encounterId} locationId={locationId} onClose={() => setIsOrdering(false)} />}
    </Panel>
  );
}
