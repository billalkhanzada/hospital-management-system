"use client";
import { Badge } from "@/components/ui/badge";
import { DataTable, type Column } from "@/components/ui/data-table";
import { formatDay, formatTime, fullName, localDay } from "@/utils/format";
import { STATUS_LABELS, STATUS_TONES, typeLabel, type Appointment } from "../types";

type AppointmentTableProps = { rows: Appointment[]; onOpen: (id: string) => void; showDate?: boolean; showPatient?: boolean };

export function AppointmentTable({ rows, onOpen, showDate, showPatient = true }: AppointmentTableProps) {
  const time = (row: Appointment): string => formatTime(row.startsAt, row.location.timezone);
  const columns: Column<Appointment>[] = [
    {
      label: "Time", hideLabelOnMobile: true,
      render: (row) => <button type="button" onClick={() => onOpen(row.id)} className="rounded text-start font-semibold text-brand hover:underline" aria-label={`Open appointment ${time(row)} ${fullName(row.patient)}`}>{showDate && `${formatDay(localDay(row.startsAt, row.location.timezone))}, `}{time(row)}</button>,
    },
    ...(showPatient ? [{ label: "Patient", render: (row: Appointment) => <><span className="font-semibold">{fullName(row.patient)}</span> <span className="text-ink-faint">{row.patient.patientNumber}</span></> }] : []),
    { label: "Doctor", render: (row) => `Dr. ${fullName(row.doctor)}` }, { label: "Location", render: (row) => row.location.name }, { label: "Type", render: (row) => typeLabel(row) },
    { label: "Status", render: (row) => <span className="inline-flex flex-wrap gap-1"><Badge tone={STATUS_TONES[row.status]}>{STATUS_LABELS[row.status]}</Badge>{row.status === "SCHEDULED" && row.moveAskedAt && <Badge tone="warn">Wants another time</Badge>}{row.status === "SCHEDULED" && row.confirmedAt && <Badge tone="good">Confirmed</Badge>}</span> },
  ];
  return <DataTable caption="Appointments" rows={rows} columns={columns} rowKey={(row) => row.id} />;
}
