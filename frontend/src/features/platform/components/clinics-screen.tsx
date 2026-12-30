"use client";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Pagination } from "@/components/ui/pagination";
import { PageHeader, Panel } from "@/components/ui/panel";
import { SearchField } from "@/components/ui/search-field";
import { Select } from "@/components/ui/select";
import { EmptyState, QueryView } from "@/components/ui/states";
import { toOptions } from "@/constants/labels";
import { KEYS } from "@/constants/query-keys";
import { useFilters } from "@/hooks/use-filters";
import { formatDay } from "@/utils/format";
import { CLINIC_LABELS, CLINIC_TONES, fetchClinics, type Clinic } from "../service";
import { ClinicMark } from "./clinic-mark";

const COLUMNS: Column<Clinic>[] = [
  { label: "Clinic", hideLabelOnMobile: true, render: (row) => <Link href={`/clinics/${row.id}`} className="flex items-center gap-3 font-semibold hover:underline"><ClinicMark clinic={row} /><span>{row.name}{row.city && <span className="block font-normal text-ink-soft">{row.city}</span>}</span></Link> },
  { label: "Status", render: (row) => <Badge tone={CLINIC_TONES[row.status]}>{CLINIC_LABELS[row.status]}</Badge> },
  { label: "Trial ends", render: (row) => (row.trialEndsAt ? formatDay(row.trialEndsAt) : "") },
  { label: "Plan", render: (row) => row.planKey ?? "None" }, { label: "Branches", align: "right", render: (row) => row._count.locations }, { label: "Staff", align: "right", render: (row) => row._count.users },
  { label: "Joined", render: (row) => formatDay(row.createdAt) },
];

// Every clinic that bought or is trying the product.
export function ClinicsScreen() {
  const { filters, setFilter, setPage } = useFilters({ search: "", status: "" });
  const query = useQuery({ queryKey: [KEYS.platform, "clinics", filters], queryFn: ({ signal }) => fetchClinics(filters, signal) });
  const newClinic = <ButtonLink href="/clinics/new">New clinic</ButtonLink>;
  const isFiltered = Boolean(filters.search || filters.status);
  return (
    <>
      <PageHeader title="Clinics" actions={newClinic} />
      <div className="mb-4 grid gap-2 sm:flex"><SearchField label="Search clinics" onSearch={(search) => setFilter({ search })} className="sm:w-72" /><Select aria-label="Status" value={filters.status} onChange={(event) => setFilter({ status: event.target.value })} options={toOptions(CLINIC_LABELS)} placeholder="Any status" className="sm:w-44" /></div>
      <Panel flush>
        <QueryView query={query} isEmpty={(data) => !data.items.length} empty={isFiltered ? <EmptyState title="No clinics match" /> : <EmptyState title="No clinics yet" action={newClinic}>Add a clinic here after it buys the product. Its admin receives the sign-in details by email.</EmptyState>}>
          {(data) => <><DataTable caption="Clinics" rows={data.items} columns={COLUMNS} rowKey={(row) => row.id} /><Pagination data={data} onPage={setPage} /></>}
        </QueryView>
      </Panel>
    </>
  );
}
