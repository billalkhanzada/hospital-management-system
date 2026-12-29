"use client";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import * as Yup from "yup";
import { SelectField, TextField } from "@/components/forms/fields";
import { FormDialog } from "@/components/forms/form-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Pagination } from "@/components/ui/pagination";
import { PageHeader, Panel } from "@/components/ui/panel";
import { Select } from "@/components/ui/select";
import { EmptyState, QueryView } from "@/components/ui/states";
import { Tabs } from "@/components/ui/tabs";
import { toOptions } from "@/constants/labels";
import { KEYS } from "@/constants/query-keys";
import { useActiveLocation } from "@/features/auth/hooks";
import { useDoctorOptions } from "@/features/doctors/hooks";
import { PatientPicker } from "@/features/patients/components/patient-picker";
import { useFilters } from "@/hooks/use-filters";
import { useSave } from "@/hooks/use-save";
import { useText } from "@/i18n/use-text";
import type { PatientRef } from "@/types/api";
import { addDays, formatDateTime, formatDay, fullName, humanize, localDay } from "@/utils/format";
import { chosen, optional } from "@/utils/validation";
import * as service from "../service";
import { WhatsappLink } from "./whatsapp";

const TABS = [{ id: "waitlist", label: "Waitlist" }, { id: "messages", label: "Messages" }] as const;
type TabId = (typeof TABS)[number]["id"];

const patientLink = (patient: PatientRef & { phone?: string }) => <><Link href={`/patients/${patient.id}`} className="font-semibold text-brand hover:underline">{fullName(patient)}</Link>{patient.phone && <span className="block text-sm text-ink-soft">{patient.phone}</span>}</>;

// Keeping in touch with patients: who waits for a time and what was sent.
export function FollowUpsScreen() {
  const wanted = useSearchParams().get("tab");
  const [tab, setTab] = useState<TabId>(TABS.find((item) => item.id === wanted)?.id ?? "waitlist");
  return (
    <>
      <PageHeader title="Follow-ups" />
      <Tabs label="Follow-ups" tabs={[...TABS]} active={tab} onChange={setTab}>
        {tab === "waitlist" && <Waitlist />}
        {tab === "messages" && <Messages />}
      </Tabs>
    </>
  );
}

const waitSchema = Yup.object({ patientId: chosen("Patient"), locationId: chosen("Location"), fromDate: chosen("First day"), toDate: chosen("Last day").test("after", "Must be the first day or later", (value, context) => !value || value >= String(context.parent.fromDate)), note: optional("Note", 255) });

function Waitlist() {
  const { say } = useText();
  const { locationId, locations, timezone } = useActiveLocation();
  const doctors = useDoctorOptions(locationId ?? undefined);
  const [isAdding, setIsAdding] = useState(false);
  const query = useQuery({ queryKey: [KEYS.followUps, "waitlist", { locationId }], queryFn: () => service.fetchWaitlist({ locationId }) });
  const move = useSave({ save: service.setWaiting, refresh: [KEYS.followUps], success: "Waitlist updated" });
  const today = localDay(new Date(), timezone);
  const columns: Column<service.Waiting>[] = [
    { label: "Patient", hideLabelOnMobile: true, render: (row) => patientLink(row.patient) }, { label: "Wants", render: (row) => <>{formatDay(row.fromDate)}{" "}{say("to")}{" "}{formatDay(row.toDate)}<span className="block text-sm text-ink-soft">{row.doctor ? `Dr. ${fullName(row.doctor.user)}` : "Any doctor"}, {row.location.name}</span></> }, { label: "Note", render: (row) => row.note ?? "-" },
    { label: "Status", render: (row) => <Badge tone={row.status === "OFFERED" ? "brand" : "warn"}>{row.status === "OFFERED" ? "Told about a free time" : "Waiting"}</Badge> },
    { label: "Change", align: "right", render: (row) => <span className="inline-flex gap-1"><Button size="sm" variant="secondary" disabled={move.isPending} aria-label={`${fullName(row.patient)} is booked`} onClick={() => move.mutate({ id: row.id, status: "BOOKED" })}>Booked</Button><Button size="sm" variant="quiet" disabled={move.isPending} aria-label={`Remove ${fullName(row.patient)}`} onClick={() => move.mutate({ id: row.id, status: "CLOSED" })}>Remove</Button></span> },
  ];
  return (
    <Panel title="Waiting for an earlier time" flush actions={<Button size="sm" onClick={() => setIsAdding(true)}>Add patient</Button>}>
      <QueryView query={query} isEmpty={(rows) => !rows.length} empty={<EmptyState title="Nobody is waiting">When an appointment is cancelled, waiting patients get a message.</EmptyState>}>{(rows) => <DataTable caption="Waitlist" rows={rows} columns={columns} rowKey={(row) => row.id} />}</QueryView>
      {isAdding && (
        <FormDialog title="Add to waitlist" initialValues={{ patientId: "", locationId: locationId ?? "", doctorId: "", fromDate: today, toDate: addDays(today, 14), note: "" }} schema={waitSchema} save={service.addToWaitlist} refresh={[KEYS.followUps]} success="Added to the waitlist" submitLabel="Add patient" onClose={() => setIsAdding(false)}>
          {() => <><PatientPicker name="patientId" label="Patient" required /><div className="grid gap-4 sm:grid-cols-2"><SelectField name="locationId" label="Location" required placeholder="Choose a location" options={locations.map((item) => ({ value: item.id, label: item.name }))} /><SelectField name="doctorId" label="Doctor" placeholder="Any doctor" options={doctors} /><TextField name="fromDate" label="First day" type="date" required min={today} /><TextField name="toDate" label="Last day" type="date" required min={today} /></div><TextField name="note" label="Note" /></>}
        </FormDialog>
      )}
    </Panel>
  );
}

function Messages() {
  const { say } = useText();
  const { timezone } = useActiveLocation();
  const { filters, setFilter, setPage } = useFilters({ status: "" });
  const query = useQuery({ queryKey: [KEYS.followUps, "messages", filters], queryFn: () => service.fetchMessages(filters) });
  const columns: Column<service.Message>[] = [
    { label: "Patient", hideLabelOnMobile: true, render: (row) => (row.patient ? patientLink(row.patient) : "-") }, { label: "Message", render: (row) => <><span className="font-semibold">{row.subject}</span>{row.error && <span className="block text-sm text-ink-soft">{row.error}</span>}</> }, { label: "By", render: (row) => (row.channel === "WHATSAPP" ? "WhatsApp" : humanize(row.channel)) },
    { label: "Created", render: (row) => formatDateTime(row.createdAt, timezone) }, { label: "Status", render: (row) => <Badge tone={service.MESSAGE_TONES[row.status]}>{service.MESSAGE_LABELS[row.status]}</Badge> },
    { label: "Send", align: "right", render: (row) => (row.channel === "WHATSAPP" && row.patient && ["TO_SEND", "SENT"].includes(row.status) ? <WhatsappLink size="sm" variant={row.status === "SENT" ? "secondary" : "primary"} phone={row.recipient} text={row.body} messageId={row.status === "TO_SEND" ? row.id : null} label={row.status === "SENT" ? "Send again" : "Send on WhatsApp"} name={`Send ${row.subject} to ${fullName(row.patient)} on WhatsApp`} /> : "-") },
  ];
  return (
    <>
      <p className="mb-4 text-sm text-ink-soft">{say("Email goes out by itself. WhatsApp messages wait here until you send them. A message counts as sent when you open it.")}</p>
      <Select aria-label="Status" value={filters.status} onChange={(event) => setFilter({ status: event.target.value })} options={toOptions(service.MESSAGE_LABELS)} placeholder="Any status" className="mb-4 sm:w-44" />
      <Panel flush><QueryView query={query} isEmpty={(data) => !data.items.length} empty={<EmptyState title="No messages yet" />}>{(data) => <><DataTable caption="Messages" rows={data.items} columns={columns} rowKey={(row) => row.id} /><Pagination data={data} onPage={setPage} /></>}</QueryView></Panel>
    </>
  );
}

