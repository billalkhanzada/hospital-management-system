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
import { chosen, optional, required } from "@/utils/validation";
import * as service from "../service";
import { WhatsappLink } from "./whatsapp";

const TABS = [{ id: "risk", label: "Likely no-shows" }, { id: "waitlist", label: "Waitlist" }, { id: "recalls", label: "Recalls" }, { id: "messages", label: "Messages" }, { id: "feedback", label: "Feedback" }] as const;
type TabId = (typeof TABS)[number]["id"];

const patientLink = (patient: PatientRef & { phone?: string }) => <><Link href={`/patients/${patient.id}`} className="font-semibold text-brand hover:underline">{fullName(patient)}</Link>{patient.phone && <span className="block text-sm text-ink-soft">{patient.phone}</span>}</>;

// Keeping in touch with patients: who may not come, who waits and who is due.
export function FollowUpsScreen() {
  const wanted = useSearchParams().get("tab");
  const [tab, setTab] = useState<TabId>(TABS.find((item) => item.id === wanted)?.id ?? "risk");
  return (
    <>
      <PageHeader title="Follow-ups" />
      <Tabs label="Follow-ups" tabs={[...TABS]} active={tab} onChange={setTab}>
        {tab === "risk" && <RiskList />}
        {tab === "waitlist" && <Waitlist />}
        {tab === "recalls" && <Recalls />}
        {tab === "messages" && <Messages />}
        {tab === "feedback" && <FeedbackList />}
      </Tabs>
    </>
  );
}

const RISK_COLUMNS: Column<service.Risk>[] = [
  { label: "Patient", hideLabelOnMobile: true, render: (row) => patientLink(row.patient) }, { label: "Appointment", render: (row) => <>{formatDateTime(row.startsAt, row.location.timezone)}<span className="block text-sm text-ink-soft">Dr. {fullName(row.doctor.user)}, {row.location.name}</span></> },
  { label: "Missed before", render: (row) => `${row.missed} of ${row.visits}` }, { label: "Estimate", align: "right", render: (row) => <Badge tone={row.risk >= 40 ? "bad" : "warn"}>{`${row.risk}%`}</Badge> },
];

function RiskList() {
  const { say } = useText();
  const { locationId } = useActiveLocation();
  const query = useQuery({ queryKey: [KEYS.followUps, "risk", { locationId }], queryFn: () => service.fetchNoShowRisk({ locationId }) });
  return (
    <Panel title="Call these patients first" flush>
      <QueryView query={query} isEmpty={(rows) => !rows.length} empty={<EmptyState title="No upcoming appointment looks risky" />}>
        {(rows) => <><DataTable caption="Likely no-shows" rows={rows} columns={RISK_COLUMNS} rowKey={(row) => row.id} /><p className="border-t border-line px-5 py-3 text-sm text-ink-soft">{say("A simple estimate from each patient's own missed visits. It is a reason to call, not a reason to refuse a booking.")}</p></>}
      </QueryView>
    </Panel>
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

const recallSchema = Yup.object({ patientId: chosen("Patient"), locationId: chosen("Location"), reason: required("Reason", 190), dueOn: chosen("Due date") });

function Recalls() {
  const { locationId, locations, timezone } = useActiveLocation();
  const [isAdding, setIsAdding] = useState(false);
  const query = useQuery({ queryKey: [KEYS.followUps, "recalls", { locationId }], queryFn: () => service.fetchRecalls({ locationId }) });
  const move = useSave({ save: service.setRecall, refresh: [KEYS.followUps], success: "Recall updated" });
  const columns: Column<service.Recall>[] = [
    { label: "Patient", hideLabelOnMobile: true, render: (row) => patientLink(row.patient) }, { label: "Reason", render: (row) => row.reason }, { label: "Due", render: (row) => formatDay(row.dueOn) }, { label: "Status", render: (row) => <Badge tone={row.status === "SENT" ? "brand" : "warn"}>{row.status === "SENT" ? "Message sent" : "Not due yet"}</Badge> },
    { label: "Change", align: "right", render: (row) => <span className="inline-flex gap-1"><Button size="sm" variant="secondary" disabled={move.isPending} aria-label={`Recall of ${fullName(row.patient)} is done`} onClick={() => move.mutate({ id: row.id, status: "DONE" })}>Done</Button><Button size="sm" variant="quiet" disabled={move.isPending} aria-label={`Cancel recall of ${fullName(row.patient)}`} onClick={() => move.mutate({ id: row.id, status: "CANCELLED" })}>Cancel</Button></span> },
  ];
  return (
    <Panel title="Patients due to come back" flush actions={<Button size="sm" onClick={() => setIsAdding(true)}>Add recall</Button>}>
      <QueryView query={query} isEmpty={(rows) => !rows.length} empty={<EmptyState title="No recalls planned">Plan check-ups such as a dental cleaning in six months.</EmptyState>}>{(rows) => <DataTable caption="Recalls" rows={rows} columns={columns} rowKey={(row) => row.id} />}</QueryView>
      {isAdding && (
        <FormDialog title="Add recall" initialValues={{ patientId: "", locationId: locationId ?? "", reason: "", dueOn: "" }} schema={recallSchema} save={service.addRecall} refresh={[KEYS.followUps]} success="Recall added" submitLabel="Add recall" onClose={() => setIsAdding(false)}>
          {() => <><PatientPicker name="patientId" label="Patient" required /><SelectField name="locationId" label="Location" required placeholder="Choose a location" options={locations.map((item) => ({ value: item.id, label: item.name }))} /><TextField name="reason" label="Reason" required placeholder="Dental check-up" /><TextField name="dueOn" label="Due date" type="date" required min={localDay(new Date(), timezone)} /></>}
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

function FeedbackList() {
  const { say } = useText();
  const { locationId, timezone } = useActiveLocation();
  const [page, setPage] = useState(1);
  const params = { page, locationId };
  const query = useQuery({ queryKey: [KEYS.followUps, "feedback", params], queryFn: () => service.fetchFeedbackList(params) });
  return (
    <Panel title="What patients say" flush>
      <QueryView query={query} isEmpty={(data) => !data.items.length} empty={<EmptyState title="No feedback yet">Patients get a link after a completed visit.</EmptyState>}>
        {(data) => (
          <>
            {data.average !== null && <p className="border-b border-line px-5 py-4"><strong className="text-2xl">{Number(data.average).toFixed(1)}</strong> {say("of 5 on average")}</p>}
            <ul className="divide-y divide-line">{data.items.map((row) => <li key={row.id} className="px-5 py-4"><p className="font-semibold">{row.rating} {say("of 5")}</p>{row.comment && <p className="mt-0.5 whitespace-pre-line">{row.comment}</p>}<p className="mt-0.5 text-sm text-ink-soft">{say("Dr.")}{" "}{fullName(row.appointment.doctor.user)}, {row.appointment.location.name}, {formatDateTime(row.appointment.startsAt, timezone)}</p></li>)}</ul>
            <Pagination data={data} onPage={setPage} />
          </>
        )}
      </QueryView>
    </Panel>
  );
}
