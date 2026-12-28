"use client";
import { useText } from "@/i18n/use-text";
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
import { SPECIALTY_LABELS, toOptions } from "@/constants/labels";
import { KEYS } from "@/constants/query-keys";
import { useActiveLocation, useCurrentUser, usePermissions } from "@/features/auth/hooks";
import { useFilters } from "@/hooks/use-filters";
import { formatMoney, fullName } from "@/utils/format";
import { fetchDoctors } from "../service";
import type { Doctor } from "../types";

export function DoctorsScreen() {
  const { say } = useText();
  const { can } = usePermissions();
  const { organization } = useCurrentUser();
  const { locationId } = useActiveLocation();
  const { filters, setFilter, setPage } = useFilters({ search: "", specialty: "" });
  const params = { ...filters, locationId };
  const query = useQuery({ queryKey: [KEYS.doctors, params], queryFn: ({ signal }) => fetchDoctors(params, signal) });
  const columns: Column<Doctor>[] = [
    { label: "Name", hideLabelOnMobile: true, render: (row) => <Link href={`/doctors/${row.id}`} className="font-semibold text-brand hover:underline">{say("Dr.")}{" "}{fullName(row)}</Link> },
    { label: "Specialty", render: (row) => SPECIALTY_LABELS[row.specialty] }, { label: "Qualifications", render: (row) => row.qualifications }, { label: "Locations", render: (row) => row.locations.map((item) => item.name).join(", ") },
    { label: "Consultation fee", align: "right", render: (row) => formatMoney(row.consultationFee, organization.currency) }, { label: "Status", render: (row) => <Badge tone={row.status === "ACTIVE" ? "good" : "neutral"}>{row.status === "ACTIVE" ? "Active" : "Inactive"}</Badge> },
  ];
  return (
    <>
      <PageHeader title="Doctors" actions={can("users.manage") && can("doctors.manage") && can("roles.manage") && <ButtonLink href="/staff?new=doctor">Add doctor</ButtonLink>} />
      <div className="mb-4 grid gap-2 sm:flex">
        <SearchField label="Search doctors" onSearch={(search) => setFilter({ search })} className="sm:w-72" />
        <Select aria-label="Specialty" value={filters.specialty} onChange={(event) => setFilter({ specialty: event.target.value })} options={toOptions(SPECIALTY_LABELS)} placeholder="Any specialty" className="sm:w-52" />
      </div>
      <Panel flush>
        <QueryView query={query} isEmpty={(data) => !data.items.length} empty={<EmptyState title="No doctors found" />}>
          {(data) => <><DataTable caption="Doctors" rows={data.items} columns={columns} rowKey={(row) => row.id} /><Pagination data={data} onPage={setPage} /></>}
        </QueryView>
      </Panel>
    </>
  );
}
