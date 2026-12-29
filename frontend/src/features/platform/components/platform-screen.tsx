"use client";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import * as Yup from "yup";
import { SelectField, TextField } from "@/components/forms/fields";
import { FormDialog } from "@/components/forms/form-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Pagination } from "@/components/ui/pagination";
import { PageHeader, Panel } from "@/components/ui/panel";
import { SearchField } from "@/components/ui/search-field";
import { Select } from "@/components/ui/select";
import { EmptyState, QueryView } from "@/components/ui/states";
import { toOptions } from "@/constants/labels";
import { KEYS } from "@/constants/query-keys";
import { TIMEZONES } from "@/constants/timezones";
import { useCurrentUser } from "@/features/auth/hooks";
import { useFilters } from "@/hooks/use-filters";
import { useSave } from "@/hooks/use-save";
import { formatDay } from "@/utils/format";
import { chosen, email, required } from "@/utils/validation";
import { addClinic, CLINIC_LABELS, CLINIC_TONES, fetchClinics, setClinicStatus, type Clinic } from "../service";

const newClinicSchema = Yup.object({ clinicName: required("Clinic group name", 120), firstName: required("First name", 80), lastName: required("Last name", 80), email: email.required("Email is required"), timezone: chosen("Timezone") });

// For the people who run the product. It shows counts, never patient records.
export function PlatformScreen() {
  const { isPlatformAdmin, organization } = useCurrentUser();
  const [isAdding, setIsAdding] = useState(false);
  if (!isPlatformAdmin) return <Panel><EmptyState title="This page is for the people who run the product" /></Panel>;
  return (
    <>
      <PageHeader title="Clinic groups" description="Every group has its own staff, patients and settings. No group can see another one." actions={<Button onClick={() => setIsAdding(true)}>New clinic group</Button>} />
      <ClinicList />
      {isAdding && (
        <FormDialog title="New clinic group" initialValues={{ clinicName: "", firstName: "", lastName: "", email: "", timezone: organization.timezone }} schema={newClinicSchema} save={addClinic} refresh={[KEYS.platform]} success="Clinic group added. The admin gets an invitation by email." submitLabel="Add clinic group" onClose={() => setIsAdding(false)}>
          {() => (
            <>
              <TextField name="clinicName" label="Clinic group name" required />
              <SelectField name="timezone" label="Timezone" required options={TIMEZONES} />
              <div className="grid gap-4 sm:grid-cols-2"><TextField name="firstName" label="First name of the admin" required /><TextField name="lastName" label="Last name of the admin" required /></div>
              <TextField name="email" label="Email of the admin" type="email" required hint="We send a link to choose a password" />
            </>
          )}
        </FormDialog>
      )}
    </>
  );
}

function ClinicList() {
  const [switching, setSwitching] = useState<Clinic | null>(null);
  const { filters, setFilter, setPage } = useFilters({ search: "", status: "" });
  const query = useQuery({ queryKey: [KEYS.platform, "clinics", filters], queryFn: ({ signal }) => fetchClinics(filters, signal) });
  const change = useSave({ save: setClinicStatus, refresh: [KEYS.platform], success: "Clinic group saved" });
  const isActive = switching?.status === "ACTIVE";
  const columns: Column<Clinic>[] = [
    { label: "Clinic group", hideLabelOnMobile: true, render: (row) => <span className="font-semibold">{row.name}</span> }, { label: "Status", render: (row) => <Badge tone={CLINIC_TONES[row.status]}>{CLINIC_LABELS[row.status]}</Badge> },
    { label: "Staff", render: (row) => row._count.users }, { label: "Locations", render: (row) => row._count.locations }, { label: "Patients", render: (row) => row._count.patients }, { label: "Added", render: (row) => formatDay(row.createdAt) },
    { label: "Actions", render: (row) => { const verb = row.status === "ACTIVE" ? "Pause" : "Reopen"; return <Button size="sm" variant="secondary" aria-label={`${verb} ${row.name}`} onClick={() => setSwitching(row)}>{verb}</Button>; } },
  ];
  return (
    <>
      <div className="mb-4 grid gap-2 sm:flex"><SearchField label="Search clinic groups" onSearch={(search) => setFilter({ search })} className="sm:w-72" /><Select aria-label="Status" value={filters.status} onChange={(event) => setFilter({ status: event.target.value })} options={toOptions(CLINIC_LABELS)} placeholder="Any status" className="sm:w-44" /></div>
      <Panel flush><QueryView query={query} isEmpty={(data) => !data.items.length} empty={<EmptyState title="No clinic group matches" />}>{(data) => <><DataTable caption="Clinic groups" rows={data.items} columns={columns} rowKey={(row) => row.id} /><Pagination data={data} onPage={setPage} /></>}</QueryView></Panel>
      {switching && (
        <ConfirmDialog title={`${isActive ? "Pause" : "Reopen"} ${switching.name}?`} confirmLabel={isActive ? "Pause clinic group" : "Reopen clinic group"} isDanger={isActive} isLoading={change.isPending} onClose={() => setSwitching(null)} onConfirm={() => change.mutate({ id: switching.id, status: isActive ? "SUSPENDED" : "ACTIVE" }, { onSettled: () => setSwitching(null) })}>
          {isActive ? "Staff can still read their records but cannot change anything. Nothing is deleted." : "Staff can work in this clinic group again."}
        </ConfirmDialog>
      )}
    </>
  );
}
