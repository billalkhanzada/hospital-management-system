"use client";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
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
import { toOptions } from "@/constants/labels";
import { KEYS } from "@/constants/query-keys";
import { useActiveLocation, useCurrentUser, usePermissions } from "@/features/auth/hooks";
import { useActiveItems } from "@/features/catalogs/hooks";
import { useFilters } from "@/hooks/use-filters";
import { formatDay, formatMoney, fullName } from "@/utils/format";
import { chosen, optional } from "@/utils/validation";
import { CLAIM_LABELS, CLAIM_TONES, fetchClaims, setClaim, type Claim, type ClaimStatus } from "../service";

// The steps a claim can take from where it is now.
const NEXT: Record<ClaimStatus, ClaimStatus[]> = { DRAFT: ["SUBMITTED", "REJECTED"], SUBMITTED: ["APPROVED", "REJECTED"], APPROVED: ["PAID", "REJECTED"], PAID: [], REJECTED: [] };

export function ClaimsScreen() {
  const { can } = usePermissions();
  const { locationId } = useActiveLocation();
  const { currency } = useCurrentUser().organization;
  const insurers = useActiveItems("insurers");
  const [editing, setEditing] = useState<Claim | null>(null);
  const { filters, setFilter, setPage } = useFilters({ status: "", insurerId: "" });
  const params = { ...filters, locationId };
  const query = useQuery({ queryKey: [KEYS.claims, params], queryFn: () => fetchClaims(params) });
  const columns: Column<Claim>[] = [
    { label: "Invoice", hideLabelOnMobile: true, render: (row) => row.invoice && <Link href={`/billing/${row.invoice.id}`} className="font-semibold text-brand hover:underline">{row.invoice.invoiceNumber}</Link> }, { label: "Patient", render: (row) => row.invoice && fullName(row.invoice.patient) },
    { label: "Insurance company", render: (row) => <>{row.insurer.name}<span className="block text-sm text-ink-soft">{row.policyNumber}</span></> }, { label: "Created", render: (row) => formatDay(row.createdAt) }, { label: "Amount", align: "right", render: (row) => formatMoney(row.amount, currency) }, { label: "Status", render: (row) => <Badge tone={CLAIM_TONES[row.status]}>{CLAIM_LABELS[row.status]}</Badge> },
    ...(can("insurance.manage") ? [{ label: "Change", align: "right" as const, render: (row: Claim) => NEXT[row.status].length > 0 && <Button size="sm" variant="secondary" aria-label={`Update claim for ${row.invoice?.invoiceNumber ?? ""}`} onClick={() => setEditing(row)}>Update</Button> }] : []),
  ];
  return (
    <>
      <PageHeader title="Insurance claims" description="Create a claim from an invoice. You send it to the company yourself and record the answer here." />
      <div className="mb-4 grid gap-2 sm:flex">
        <Select aria-label="Status" value={filters.status} onChange={(event) => setFilter({ status: event.target.value })} options={toOptions(CLAIM_LABELS)} placeholder="Any status" className="sm:w-44" />
        <Select aria-label="Insurance company" value={filters.insurerId} onChange={(event) => setFilter({ insurerId: event.target.value })} options={insurers.map((item) => ({ value: item.id, label: item.name }))} placeholder="Any company" className="sm:w-56" />
      </div>
      <Panel flush><QueryView query={query} isEmpty={(data) => !data.items.length} empty={<EmptyState title="No claims found" />}>{(data) => <><DataTable caption="Insurance claims" rows={data.items} columns={columns} rowKey={(row) => row.id} /><Pagination data={data} onPage={setPage} /></>}</QueryView></Panel>
      {editing && (
        <FormDialog title="Update claim" width="sm" initialValues={{ status: NEXT[editing.status][0] ?? "", reference: editing.reference ?? "", note: editing.note ?? "" }} schema={Yup.object({ status: chosen("Status"), reference: optional("Reference", 100), note: optional("Note", 255) })} save={(values) => setClaim({ id: editing.id, ...values })} refresh={[KEYS.claims, KEYS.invoices]} success="Claim updated" submitLabel="Save claim" onClose={() => setEditing(null)}>
          {() => <><SelectField name="status" label="Status" required options={NEXT[editing.status].map((value) => ({ value, label: CLAIM_LABELS[value] }))} hint="Paid also records an insurance payment on the invoice" /><TextField name="reference" label="Reference" hint="Number from the insurance company" /><TextField name="note" label="Note" /></>}
        </FormDialog>
      )}
    </>
  );
}
