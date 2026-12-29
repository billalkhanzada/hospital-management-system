"use client";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Pagination } from "@/components/ui/pagination";
import { PageHeader, Panel } from "@/components/ui/panel";
import { SearchField } from "@/components/ui/search-field";
import { Select } from "@/components/ui/select";
import { EmptyState, QueryView } from "@/components/ui/states";
import { KEYS } from "@/constants/query-keys";
import { useActiveLocation } from "@/features/auth/hooks";
import { Say } from "@/i18n/say";
import { useFilters } from "@/hooks/use-filters";
import { formatDay, fullName } from "@/utils/format";
import { fetchPrescriptions, type Prescription } from "../service";
import { MedicineList } from "./medicine-list";

const COLUMNS: Column<Prescription>[] = [
  { label: "Patient", hideLabelOnMobile: true, render: (row) => <Link href={`/patients/${row.patient.id}`} className="font-semibold text-brand hover:underline">{fullName(row.patient)}</Link> },
  { label: "Medicines", render: (row) => <MedicineList items={row.items} /> }, { label: "Doctor", render: (row) => `Dr. ${fullName(row.doctor)}` }, { label: "Date", render: (row) => formatDay(row.createdAt) },
  { label: "Status", render: (row) => <Badge tone={row.status === "ACTIVE" ? "good" : "bad"}>{row.status === "ACTIVE" ? "Active" : "Cancelled"}</Badge> },
  { label: "Visit", render: (row) => <Link href={`/encounters/${row.encounterId}`} className="font-semibold text-brand hover:underline"><Say text="Open visit" /></Link> },
];

export function PrescriptionsScreen() {
  const { locationId } = useActiveLocation();
  const { filters, setFilter, setPage } = useFilters({ search: "", status: "" });
  const params = { ...filters, locationId };
  const query = useQuery({ queryKey: [KEYS.prescriptions, params], queryFn: ({ signal }) => fetchPrescriptions(params, signal) });
  return (
    <>
      <PageHeader title="Prescriptions" description="Doctors write prescriptions during a visit." />
      <div className="mb-4 grid gap-2 sm:flex">
        <SearchField label="Search by patient" onSearch={(search) => setFilter({ search })} className="sm:w-72" />
        <Select aria-label="Status" value={filters.status} onChange={(event) => setFilter({ status: event.target.value })} options={[{ value: "ACTIVE", label: "Active" }, { value: "CANCELLED", label: "Cancelled" }]} placeholder="Any status" className="sm:w-40" />
      </div>
      <Panel flush><QueryView query={query} isEmpty={(data) => !data.items.length} empty={<EmptyState title="No prescriptions found" />}>{(data) => <><DataTable caption="Prescriptions" rows={data.items} columns={COLUMNS} rowKey={(row) => row.id} /><Pagination data={data} onPage={setPage} /></>}</QueryView></Panel>
    </>
  );
}
