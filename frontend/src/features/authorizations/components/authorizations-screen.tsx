"use client";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Pagination } from "@/components/ui/pagination";
import { PageHeader, Panel } from "@/components/ui/panel";
import { Select } from "@/components/ui/select";
import { EmptyState, QueryView } from "@/components/ui/states";
import { toOptions } from "@/constants/labels";
import { KEYS } from "@/constants/query-keys";
import { useActiveLocation } from "@/features/auth/hooks";
import { useText } from "@/i18n/use-text";
import type { PatientRef } from "@/types/api";
import { formatDay, fullName } from "@/utils/format";
import { AUTHORIZATION_LABELS, AUTHORIZATION_TONES, fetchAuthorizations, type Authorization } from "../service";
import { AuthorizationDialog } from "./authorization-dialog";

export function AuthorizationsScreen() {
  const { locationId } = useActiveLocation();
  return <><PageHeader title="Insurance approvals" description="Approved visits, hours and dates, with a warning before they run out." /><AuthorizationList filter={{ locationId }} /></>;
}

const left = (used: number | string, approved: number | string | null): string => (approved === null ? String(used) : `${used} / ${approved}`);

// Approvals of the whole clinic or of one patient.
export function AuthorizationList({ filter, patient }: { filter: { locationId?: string | null; patientId?: string }; patient?: PatientRef }) {
  const { say } = useText();
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<Authorization | "new" | null>(null);
  const params = { ...filter, status, page };
  const query = useQuery({ queryKey: [KEYS.authorizations, params], queryFn: ({ signal }) => fetchAuthorizations(params, signal) });
  const columns: Column<Authorization>[] = [
    { label: "Service", hideLabelOnMobile: true, render: (row) => <button type="button" onClick={() => setOpen(row)} className="rounded text-start font-semibold text-brand hover:underline">{row.service}</button> }, ...(patient ? [] : [{ label: "Patient", render: (row: Authorization) => fullName(row.patient) }]),
    { label: "Insurer", render: (row) => row.insurer?.name ?? "" }, { label: "Number", render: (row) => row.number ?? "" }, { label: "Visits used", render: (row) => left(row.visitsUsed, row.visitsApproved) }, { label: "Hours used", render: (row) => left(row.hoursUsed, row.hoursApproved) }, { label: "Last day", render: (row) => formatDay(row.endsOn) },
    { label: "Status", render: (row) => <span className="space-y-1"><Badge tone={AUTHORIZATION_TONES[row.status]}>{AUTHORIZATION_LABELS[row.status]}</Badge>{row.warning && <span className="block text-sm font-semibold text-bad">{say(row.warning)}</span>}</span> },
  ];
  return (
    <>
      <Panel title="Approvals" flush actions={<div className="flex gap-2"><Select aria-label="Status" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }} options={toOptions(AUTHORIZATION_LABELS)} placeholder="Any status" className="w-40" /><Button onClick={() => setOpen("new")}>New request</Button></div>}>
        <QueryView query={query} isEmpty={(data) => !data.items.length} empty={<EmptyState title="No approvals yet" />}>{(data) => <><DataTable caption="Approvals" rows={data.items} columns={columns} rowKey={(row) => row.id} /><Pagination data={data} onPage={setPage} /></>}</QueryView>
      </Panel>
      {open && <AuthorizationDialog item={open === "new" ? undefined : open} patient={patient} onClose={() => setOpen(null)} />}
    </>
  );
}
