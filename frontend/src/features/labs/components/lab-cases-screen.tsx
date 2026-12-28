"use client";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataTable, type Column } from "@/components/ui/data-table";
import { PageHeader, Panel } from "@/components/ui/panel";
import { EmptyState, QueryView } from "@/components/ui/states";
import { KEYS } from "@/constants/query-keys";
import { useActiveLocation, usePermissions } from "@/features/auth/hooks";
import { useSave } from "@/hooks/use-save";
import { formatDay, fullName, localDay } from "@/utils/format";
import { CASE_LABELS, CASE_TONES, fetchLabCases, setCaseStatus, type LabCase } from "../service";

// Crowns, dentures and other work that is with an outside dental lab.
export function LabCasesScreen() {
  const { locationId } = useActiveLocation();
  const query = useQuery({ queryKey: [KEYS.labCases, { locationId }], queryFn: () => fetchLabCases({ locationId }) });
  return (
    <>
      <PageHeader title="Dental lab cases" description="New cases are added from the patient's charts." />
      <Panel flush><QueryView query={query} isEmpty={(rows) => !rows.length} empty={<EmptyState title="No work at a dental lab" />}>{(rows) => <LabCaseTable rows={rows} showPatient />}</QueryView></Panel>
    </>
  );
}

export function LabCaseTable({ rows, showPatient = false }: { rows: LabCase[]; showPatient?: boolean }) {
  const { can } = usePermissions();
  const { timezone } = useActiveLocation();
  const today = localDay(new Date(), timezone);
  const move = useSave({ save: setCaseStatus, refresh: [KEYS.labCases, KEYS.records], success: "Lab case updated" });
  const isLate = (row: LabCase): boolean => row.status === "SENT" && Boolean(row.dueOn && row.dueOn.slice(0, 10) < today);
  const columns: Column<LabCase>[] = [
    { label: "Work", hideLabelOnMobile: true, render: (row) => <><span className="font-semibold">{row.item}</span><span className="block text-sm text-ink-soft">{[row.teeth && `Teeth ${row.teeth}`, row.shade && `shade ${row.shade}`].filter(Boolean).join(", ")}</span></> },
    ...(showPatient ? [{ label: "Patient", render: (row: LabCase) => row.patient && <Link href={`/patients/${row.patient.id}`} className="font-semibold text-brand hover:underline">{fullName(row.patient)}</Link> }] : []),
    { label: "Lab", render: (row) => row.labName }, { label: "Sent", render: (row) => formatDay(row.sentOn) }, { label: "Due", render: (row) => <span className={isLate(row) ? "font-semibold text-bad" : ""}>{formatDay(row.dueOn) || "-"}{isLate(row) && ", late"}</span> },
    { label: "Status", render: (row) => <Badge tone={CASE_TONES[row.status]}>{CASE_LABELS[row.status]}</Badge> },
    ...(can("encounters.update") ? [{ label: "Next step", align: "right" as const, render: (row: LabCase) => {
      const next = row.status === "SENT" ? "RECEIVED" : row.status === "RECEIVED" ? "FITTED" : null;
      return next && <Button size="sm" variant="secondary" disabled={move.isPending} aria-label={`Mark ${row.item} ${CASE_LABELS[next].toLowerCase()}`} onClick={() => move.mutate({ id: row.id, status: next })}>{next === "RECEIVED" ? "Mark received" : "Mark fitted"}</Button>;
    } }] : []),
  ];
  return <DataTable caption="Dental lab cases" rows={rows} columns={columns} rowKey={(row) => row.id} />;
}
