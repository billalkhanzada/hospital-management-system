"use client";
import { useQuery } from "@tanstack/react-query";
import { Plus } from "@/components/ui/icons";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Pagination } from "@/components/ui/pagination";
import { PageHeader, Panel } from "@/components/ui/panel";
import { SearchField } from "@/components/ui/search-field";
import { Select } from "@/components/ui/select";
import { EmptyState, QueryView } from "@/components/ui/states";
import { toOptions } from "@/constants/labels";
import { KEYS } from "@/constants/query-keys";
import { useActiveLocation, usePermissions } from "@/features/auth/hooks";
import { useFilters } from "@/hooks/use-filters";
import { useSave } from "@/hooks/use-save";
import { ageFrom, formatDay, fullName } from "@/utils/format";
import { exportPatients, fetchPatients } from "../service";
import { GENDER_LABELS, type PatientRow } from "../types";
import { ImportDialog } from "./import-dialog";
import { PatientFormDialog } from "./patient-form";

const COLUMNS: Column<PatientRow>[] = [
  { label: "Name", hideLabelOnMobile: true, render: (row) => <Link href={`/patients/${row.id}`} className="font-semibold text-brand hover:underline">{fullName(row)}</Link> },
  { label: "Number", render: (row) => <>{row.patientNumber} {row.isRestricted && <Badge tone="bad">Restricted</Badge>}</> }, { label: "Age", render: (row) => ageFrom(row.dateOfBirth) }, { label: "Gender", render: (row) => GENDER_LABELS[row.gender as keyof typeof GENDER_LABELS] },
  { label: "Phone", render: (row) => row.phone }, { label: "Home location", render: (row) => row.location.name }, { label: "Registered", render: (row) => (row.archivedAt ? <Badge>Archived</Badge> : formatDay(row.createdAt)) },
];

export function PatientsScreen() {
  const { can } = usePermissions();
  const router = useRouter();
  const { locationId } = useActiveLocation();
  const [isAdding, setIsAdding] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const download = useSave({ save: exportPatients, refresh: [] });
  const { filters, setFilter, setPage } = useFilters({ search: "", gender: "", archived: "" });
  const params = { ...filters, locationId };
  const query = useQuery({ queryKey: [KEYS.patients, params], queryFn: ({ signal }) => fetchPatients(params, signal) });
  const addButton = can("patients.create") && <Button onClick={() => setIsAdding(true)}><Plus className="size-4" aria-hidden /> Register patient</Button>;
  return (
    <>
      <PageHeader title="Patients" actions={<>{can("audit.view") && <Button variant="quiet" isLoading={download.isPending} onClick={() => download.mutate(undefined)}>Download list</Button>}{can("patients.create") && <Button variant="secondary" onClick={() => setIsImporting(true)}>Add from file</Button>}{addButton}</>} />
      <div className="mb-4 grid gap-2 sm:flex">
        <SearchField label="Search by name, number or phone" onSearch={(search) => setFilter({ search })} className="sm:w-80" />
        <Select aria-label="Gender" value={filters.gender} onChange={(event) => setFilter({ gender: event.target.value })} options={toOptions(GENDER_LABELS)} placeholder="Any gender" className="sm:w-44" />
        <Select aria-label="Records" value={filters.archived} onChange={(event) => setFilter({ archived: event.target.value })} options={[{ value: "true", label: "Archived patients" }]} placeholder="Current patients" className="sm:w-48" />
      </div>
      <Panel flush>
        <QueryView query={query} isEmpty={(data) => !data.items.length} empty={<EmptyState title={filters.search ? "No patient matches your search" : "No patients here yet"}>{filters.search ? "Check the spelling, or search by phone number." : "Registered patients appear in this list."}</EmptyState>}>
          {(data) => <><DataTable caption="Patients" rows={data.items} columns={COLUMNS} rowKey={(row) => row.id} /><Pagination data={data} onPage={setPage} /></>}
        </QueryView>
      </Panel>
      {isImporting && <ImportDialog onClose={() => setIsImporting(false)} />}
      {isAdding && <PatientFormDialog onClose={() => setIsAdding(false)} onCreated={(id) => router.push(`/patients/${id}`)} />}
    </>
  );
}
