"use client";
import { useText } from "@/i18n/use-text";
import { useQuery } from "@tanstack/react-query";
import { MoreHorizontal } from "@/components/ui/icons";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Dropdown, menuItemClass } from "@/components/ui/dropdown";
import { Pagination } from "@/components/ui/pagination";
import { PageHeader, Panel } from "@/components/ui/panel";
import { SearchField } from "@/components/ui/search-field";
import { Select } from "@/components/ui/select";
import { EmptyState, QueryView } from "@/components/ui/states";
import { KEYS } from "@/constants/query-keys";
import { useActiveLocation, useCurrentUser, usePermissions } from "@/features/auth/hooks";
import { useFilters } from "@/hooks/use-filters";
import { useSave } from "@/hooks/use-save";
import { formatDateTime, fullName } from "@/utils/format";
import { fetchStaff, setStaffStatus } from "../service";
import type { StaffMember } from "../types";
import { StaffFormDialog } from "./staff-form";

export function StaffScreen() {
  const { say } = useText();
  const { can } = usePermissions();
  const user = useCurrentUser();
  const router = useRouter();
  const newKind = useSearchParams().get("new");
  const { locationId } = useActiveLocation();
  const [isAdding, setIsAdding] = useState(false);
  const [editing, setEditing] = useState<StaffMember | null>(null);
  const [switching, setSwitching] = useState<StaffMember | null>(null);
  const { filters, setFilter, setPage } = useFilters({ search: "", status: "" });
  const params = { ...filters, locationId };
  const query = useQuery({ queryKey: [KEYS.users, params], queryFn: ({ signal }) => fetchStaff(params, signal) });
  const setStatus = useSave({ save: setStaffStatus, refresh: [KEYS.users, KEYS.doctors, KEYS.dashboard], success: "Account updated" });
  const columns: Column<StaffMember>[] = [
    { label: "Name", hideLabelOnMobile: true, render: (row) => <><span className="font-semibold">{fullName(row)}</span><span className="block text-ink-soft">{row.email}</span></> },
    { label: "Role", render: (row) => row.roles.map((role) => role.name).join(", ") }, { label: "Job title", render: (row) => (row.doctor ? <Link href={`/doctors/${row.doctor.id}`} className="font-semibold text-brand hover:underline">{say("Doctor profile")}</Link> : row.jobTitle) }, { label: "Locations", render: (row) => row.locations.map((item) => item.name).join(", ") },
    { label: "Last sign-in", render: (row) => (row.lastLoginAt ? formatDateTime(row.lastLoginAt, user.organization.timezone) : <span className="text-ink-faint">{say("Never")}</span>) }, { label: "Status", render: (row) => <Badge tone={row.status === "ACTIVE" ? "good" : "neutral"}>{row.status === "ACTIVE" ? "Active" : "Inactive"}</Badge> },
    ...(can("users.manage") ? [{
      label: "Actions", align: "right" as const, render: (row: StaffMember) => row.id !== user.id && (
        <Dropdown label={`Actions for ${fullName(row)}`} triggerClass="ms-auto grid size-9 place-items-center rounded-control hover:bg-canvas" trigger={<MoreHorizontal className="size-4" aria-hidden />}>
          {(close) => <><button type="button" role="menuitem" className={menuItemClass} onClick={() => { close(); setEditing(row); }}>{say("Edit")}</button><button type="button" role="menuitem" className={menuItemClass} onClick={() => { close(); setSwitching(row); }}>{row.status === "ACTIVE" ? "Deactivate account" : "Activate account"}</button></>}
        </Dropdown>
      ),
    }] : []),
  ];
  const willDeactivate = switching?.status === "ACTIVE";
  const closeForm = (): void => { setIsAdding(false); if (newKind) router.replace("/staff"); };
  return (
    <>
      <PageHeader title="Staff" actions={can("users.manage") && <Button onClick={() => setIsAdding(true)}>Add staff member</Button>} />
      <div className="mb-4 grid gap-2 sm:flex"><SearchField label="Search by name or email" onSearch={(search) => setFilter({ search })} className="sm:w-72" /><Select aria-label="Status" value={filters.status} onChange={(event) => setFilter({ status: event.target.value })} options={[{ value: "ACTIVE", label: "Active" }, { value: "INACTIVE", label: "Inactive" }]} placeholder="Any status" className="sm:w-40" /></div>
      <Panel flush><QueryView query={query} isEmpty={(data) => !data.items.length} empty={<EmptyState title="No staff found" />}>{(data) => <><DataTable caption="Staff" rows={data.items} columns={columns} rowKey={(row) => row.id} /><Pagination data={data} onPage={setPage} /></>}</QueryView></Panel>
      {(isAdding || (newKind && can("users.manage"))) && <StaffFormDialog startAsDoctor={newKind === "doctor"} onClose={closeForm} />}
      {editing && <StaffFormDialog member={editing} onClose={() => setEditing(null)} />}
      {switching && (
        <ConfirmDialog title={willDeactivate ? "Deactivate this account?" : "Activate this account?"} confirmLabel={willDeactivate ? "Deactivate account" : "Activate account"} isDanger={willDeactivate} isLoading={setStatus.isPending} onClose={() => setSwitching(null)} onConfirm={() => setStatus.mutate({ id: switching.id, status: willDeactivate ? "INACTIVE" : "ACTIVE" }, { onSuccess: () => setSwitching(null) })}>
          {willDeactivate ? `${fullName(switching)} is signed out at once and cannot sign in. Their past work stays on record.` : `${fullName(switching)} can sign in again with their existing password.`}
        </ConfirmDialog>
      )}
    </>
  );
}
