"use client";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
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
import { useActiveLocation, usePermissions } from "@/features/auth/hooks";
import { formatDay, fullName } from "@/utils/format";
import { fetchIntake } from "../service";
import type { IntakeRow } from "../types";
import { FilledFormDialog, FORM_LABELS, FORM_TONES, MissingAnswers } from "./patient-forms";

// Which patients finished their forms, and what is still missing.
export function IntakeScreen() {
  const { can } = usePermissions();
  const { locationId } = useActiveLocation();
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<IntakeRow | null>(null);
  const params = { locationId, status, page };
  const query = useQuery({ queryKey: [KEYS.patientForms, "all", params], queryFn: ({ signal }) => fetchIntake(params, signal) });
  const columns: Column<IntakeRow>[] = [
    { label: "Patient", hideLabelOnMobile: true, render: (row) => <Link href={`/patients/${row.patient.id}?tab=forms`} className="font-semibold text-brand hover:underline">{fullName(row.patient)}</Link> }, { label: "Form", render: (row) => row.name },
    { label: "Status", render: (row) => <span><Badge tone={FORM_TONES[row.status]}>{FORM_LABELS[row.status]}</Badge><MissingAnswers form={row} /></span> }, { label: "Date", render: (row) => formatDay(row.completedAt ?? row.createdAt) },
    ...(can("patients.documents") ? [{ label: "Answers", align: "right" as const, render: (row: IntakeRow) => row.status !== "CANCELLED" && <Button size="sm" variant="secondary" aria-label={`Open ${row.name}, ${fullName(row.patient)}`} onClick={() => setOpen(row)}>Open</Button> }] : []),
  ];
  return (
    <>
      <PageHeader title="Intake forms" description="Forms patients fill in before a visit, with everything that is still missing." />
      <Select aria-label="Status" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }} options={toOptions(FORM_LABELS)} placeholder="Any status" className="mb-4 sm:w-60" />
      <Panel flush><QueryView query={query} isEmpty={(data) => !data.items.length} empty={<EmptyState title="No forms here">Send a form from a patient record, or add forms to a visit type so they go out by themselves.</EmptyState>}>{(data) => <><DataTable caption="Intake forms" rows={data.items} columns={columns} rowKey={(row) => row.id} /><Pagination data={data} onPage={setPage} /></>}</QueryView></Panel>
      {open && <FilledFormDialog id={open.id} patient={open.patient} onClose={() => setOpen(null)} />}
    </>
  );
}
