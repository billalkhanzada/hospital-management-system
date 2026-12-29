"use client";
import { useQuery } from "@tanstack/react-query";
import { Formik } from "formik";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Pagination } from "@/components/ui/pagination";
import { PageHeader, Panel } from "@/components/ui/panel";
import { Select } from "@/components/ui/select";
import { EmptyState, QueryView } from "@/components/ui/states";
import { Tabs } from "@/components/ui/tabs";
import { toOptions } from "@/constants/labels";
import { KEYS } from "@/constants/query-keys";
import { useCurrentUser, usePermissions } from "@/features/auth/hooks";
import { PatientPicker } from "@/features/patients/components/patient-picker";
import { fetchEmergencyAccess } from "@/features/patients/service";
import { fetchStaff } from "@/features/staff/service";
import { useText } from "@/i18n/use-text";
import { formatDateTime, fullName, humanize } from "@/utils/format";
import { fetchAudit, type AuditEntry } from "../service";

const ENTITY_LABELS = { User: "Accounts", Patient: "Patients", Encounter: "Visits", Appointment: "Appointments", Invoice: "Invoices", Prescription: "Prescriptions", Role: "Roles", Doctor: "Doctors", Location: "Locations", Task: "Tasks", Organization: "Settings", Report: "Reports" };
const ACTION_LABELS = { VIEW: "Opened", EDIT: "Changed", EXPORT: "Exported", SIGN_IN: "Sign-ins" };
type View = "log" | "emergency";

export function AuditScreen() {
  const { can } = usePermissions();
  const wanted = useSearchParams().get("tab");
  const [view, setView] = useState<View>(wanted === "emergency" ? "emergency" : "log");
  return (
    <>
      <PageHeader title="Audit log" description="Who opened or changed records. Entries cannot be edited." />
      {can("records.restricted") ? <Tabs label="Audit log" tabs={[{ id: "log", label: "All activity" }, { id: "emergency", label: "Emergency access" }]} active={view} onChange={setView}>{view === "log" ? <ActivityLog /> : <EmergencyLog />}</Tabs> : <ActivityLog />}
    </>
  );
}

function ActivityLog() {
  const { can } = usePermissions();
  const { timezone } = useCurrentUser().organization;
  const [filters, setFilters] = useState({ entity: "", action: "", userId: "" });
  const [paging, setPaging] = useState({ patientId: "", page: 1 });
  const users = useQuery({ queryKey: [KEYS.users, "choices"], queryFn: () => fetchStaff({ pageSize: 100 }), enabled: can("users.view") });
  const change = (changes: Partial<typeof filters>): void => { setFilters({ ...filters, ...changes }); setPaging({ ...paging, page: 1 }); };
  return (
    <Formik initialValues={{ patientId: "" }} onSubmit={() => undefined}>
      {({ values: { patientId } }) => (
        <>
          <div className="mb-4 grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Select aria-label="Activity" value={filters.action} onChange={(event) => change({ action: event.target.value })} options={toOptions(ACTION_LABELS)} placeholder="Any activity" />
            <Select aria-label="Record type" value={filters.entity} onChange={(event) => change({ entity: event.target.value })} options={toOptions(ENTITY_LABELS)} placeholder="All records" />
            {can("users.view") && <Select aria-label="Person" value={filters.userId} onChange={(event) => change({ userId: event.target.value })} options={(users.data?.items ?? []).map((item) => ({ value: item.id, label: fullName(item) }))} placeholder="Everyone" />}
            {can("patients.view") && <PatientPicker name="patientId" label="Patient" />}
          </div>
          {/* A new patient starts again at the first page. */}
          <LogTable params={{ ...filters, patientId, page: paging.patientId === patientId ? paging.page : 1 }} timezone={timezone} onPage={(page) => setPaging({ patientId, page })} />
        </>
      )}
    </Formik>
  );
}

function LogTable({ params, timezone, onPage }: { params: object; timezone: string; onPage: (page: number) => void }) {
  const query = useQuery({ queryKey: [KEYS.audit, params], queryFn: () => fetchAudit(params) });
  const columns: Column<AuditEntry>[] = [
    { label: "Action", hideLabelOnMobile: true, render: (row) => <span className="font-semibold">{humanize(row.action.replace(".", " "))}</span> }, { label: "Person", render: (row) => (row.user ? fullName(row.user) : "System") }, { label: "Record", render: (row) => ENTITY_LABELS[row.entity as keyof typeof ENTITY_LABELS] ?? humanize(row.entity) },
    { label: "Record id", render: (row) => <span className="text-ink-faint">{row.entityId?.slice(-12)}</span> }, { label: "Time", render: (row) => formatDateTime(row.createdAt, timezone) },
  ];
  return <Panel flush><QueryView query={query} isEmpty={(data) => !data.items.length} empty={<EmptyState title="Nothing recorded yet" />}>{(data) => <><DataTable caption="Audit log" rows={data.items} columns={columns} rowKey={(row) => row.id} /><Pagination data={data} onPage={onPage} /></>}</QueryView></Panel>;
}

// Every time someone opened a restricted record, with the reason they wrote.
function EmergencyLog() {
  const { say } = useText();
  const { timezone } = useCurrentUser().organization;
  const query = useQuery({ queryKey: [KEYS.emergency], queryFn: fetchEmergencyAccess });
  return (
    <Panel flush>
      <QueryView query={query} isEmpty={(rows) => !rows.length} empty={<EmptyState title="Nobody has used emergency access">{say("Restricted records were opened only by the treating team.")}</EmptyState>}>
        {(rows) => <DataTable caption="Emergency access" rows={rows} rowKey={(row) => row.id} columns={[{ label: "Patient", hideLabelOnMobile: true, render: (row) => <Link href={`/patients/${row.patient.id}`} className="font-semibold text-brand hover:underline">{fullName(row.patient)}</Link> }, { label: "Person", render: (row) => row.userName }, { label: "Reason", render: (row) => row.reason }, { label: "Time", render: (row) => formatDateTime(row.createdAt, timezone) }]} />}
      </QueryView>
    </Panel>
  );
}
