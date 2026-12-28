"use client";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Pagination } from "@/components/ui/pagination";
import { PageHeader, Panel } from "@/components/ui/panel";
import { Select } from "@/components/ui/select";
import { EmptyState, QueryView } from "@/components/ui/states";
import { toOptions } from "@/constants/labels";
import { KEYS } from "@/constants/query-keys";
import { useCurrentUser } from "@/features/auth/hooks";
import { formatDateTime, fullName, humanize } from "@/utils/format";
import { fetchAudit, type AuditEntry } from "../service";

const ENTITY_LABELS = { User: "Accounts", Patient: "Patients", Encounter: "Visits", Appointment: "Appointments", Invoice: "Invoices", Prescription: "Prescriptions", Role: "Roles", Doctor: "Doctors", Location: "Locations", Task: "Tasks", Organization: "Settings", Report: "Reports" };

export function AuditScreen() {
  const { timezone } = useCurrentUser().organization;
  const [entity, setEntity] = useState("");
  const [page, setPage] = useState(1);
  const query = useQuery({ queryKey: [KEYS.audit, { entity, page }], queryFn: () => fetchAudit({ entity, page }) });
  const columns: Column<AuditEntry>[] = [
    { label: "Action", hideLabelOnMobile: true, render: (row) => <span className="font-semibold">{humanize(row.action.replace(".", " "))}</span> }, { label: "Person", render: (row) => (row.user ? fullName(row.user) : "System") }, { label: "Record", render: (row) => ENTITY_LABELS[row.entity as keyof typeof ENTITY_LABELS] ?? row.entity },
    { label: "Record id", render: (row) => <span className="text-ink-faint">{row.entityId?.slice(-12)}</span> }, { label: "Time", render: (row) => formatDateTime(row.createdAt, timezone) },
  ];
  return (
    <>
      <PageHeader title="Audit log" description="Who opened or changed records. Entries cannot be edited." />
      <Select aria-label="Record type" value={entity} onChange={(event) => { setEntity(event.target.value); setPage(1); }} options={toOptions(ENTITY_LABELS)} placeholder="All records" className="mb-4 sm:w-52" />
      <Panel flush><QueryView query={query} isEmpty={(data) => !data.items.length} empty={<EmptyState title="Nothing recorded yet" />}>{(data) => <><DataTable caption="Audit log" rows={data.items} columns={columns} rowKey={(row) => row.id} /><Pagination data={data} onPage={setPage} /></>}</QueryView></Panel>
    </>
  );
}
