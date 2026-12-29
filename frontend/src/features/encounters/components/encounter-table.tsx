"use client";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { DataTable, type Column } from "@/components/ui/data-table";
import { SPECIALTY_LABELS } from "@/constants/labels";
import { formatDateTime, fullName } from "@/utils/format";
import type { EncounterRow } from "../types";

export const EncounterStatusBadge = ({ status }: { status: EncounterRow["status"] }) => <Badge tone={status === "SIGNED" ? "good" : "warn"}>{status === "SIGNED" ? "Signed" : "Not signed"}</Badge>;

export function EncounterTable({ rows, showPatient = true }: { rows: EncounterRow[]; showPatient?: boolean }) {
  const columns: Column<EncounterRow>[] = [
    { label: "Visit", hideLabelOnMobile: true, render: (row) => <Link href={`/encounters/${row.id}`} className="font-semibold text-brand hover:underline">{row.chiefComplaint}</Link> },
    ...(showPatient ? [{ label: "Patient", render: (row: EncounterRow) => fullName(row.patient) }] : []),
    { label: "Doctor", render: (row) => `Dr. ${fullName(row.doctor)}` }, { label: "Specialty", render: (row) => SPECIALTY_LABELS[row.specialty] }, { label: "Location", render: (row) => row.location.name },
    { label: "Started", render: (row) => formatDateTime(row.startedAt, row.location.timezone) }, { label: "Status", render: (row) => <EncounterStatusBadge status={row.status} /> },
  ];
  return <DataTable caption="Visits" rows={rows} columns={columns} rowKey={(row) => row.id} />;
}
