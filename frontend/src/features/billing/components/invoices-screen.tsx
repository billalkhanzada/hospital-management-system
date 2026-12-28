"use client";
import { useQuery } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Pagination } from "@/components/ui/pagination";
import { PageHeader, Panel } from "@/components/ui/panel";
import { SearchField } from "@/components/ui/search-field";
import { Select } from "@/components/ui/select";
import { EmptyState, QueryView } from "@/components/ui/states";
import { KEYS } from "@/constants/query-keys";
import { fetchAppointment } from "@/features/appointments/service";
import { useActiveLocation, usePermissions } from "@/features/auth/hooks";
import { useFilters } from "@/hooks/use-filters";
import { fetchInvoices } from "../service";
import { INVOICE_LABELS } from "../types";
import { InvoiceFormDialog } from "./invoice-form";
import { InvoiceTable } from "./invoice-table";

const STATUS_OPTIONS = [{ value: "OUTSTANDING", label: "Money owed" }, ...Object.entries(INVOICE_LABELS).map(([value, label]) => ({ value, label }))];

export function InvoicesScreen() {
  const { can } = usePermissions();
  const router = useRouter();
  const appointmentId = useSearchParams().get("new");
  const { locationId } = useActiveLocation();
  const [isAdding, setIsAdding] = useState(false);
  const { filters, setFilter, setPage } = useFilters({ search: "", status: "" });
  const isOutstanding = filters.status === "OUTSTANDING";
  const params = { ...filters, status: isOutstanding ? "" : filters.status, outstanding: isOutstanding, locationId };
  const query = useQuery({ queryKey: [KEYS.invoices, params], queryFn: ({ signal }) => fetchInvoices(params, signal) });
  return (
    <>
      <PageHeader title="Invoices" actions={can("billing.create") && <Button onClick={() => setIsAdding(true)}>New invoice</Button>} />
      <div className="mb-4 grid gap-2 sm:flex"><SearchField label="Search by invoice or patient" onSearch={(search) => setFilter({ search })} className="sm:w-80" /><Select aria-label="Status" value={filters.status} onChange={(event) => setFilter({ status: event.target.value })} options={STATUS_OPTIONS} placeholder="Any status" className="sm:w-44" /></div>
      <Panel flush><QueryView query={query} isEmpty={(data) => !data.items.length} empty={<EmptyState title="No invoices found" />}>{(data) => <><InvoiceTable rows={data.items} /><Pagination data={data} onPage={setPage} /></>}</QueryView></Panel>
      {isAdding && <InvoiceFormDialog onClose={() => setIsAdding(false)} />}
      {appointmentId && can("billing.create") && <AppointmentInvoice id={appointmentId} onClose={() => router.replace("/billing")} />}
    </>
  );
}

// Loads the appointment first so the form opens already filled in.
function AppointmentInvoice({ id, onClose }: { id: string; onClose: () => void }) {
  const query = useQuery({ queryKey: [KEYS.appointments, "detail", id], queryFn: () => fetchAppointment(id), placeholderData: undefined });
  if (query.data) return <InvoiceFormDialog appointment={query.data} onClose={onClose} />;
  return <Modal title="New invoice" onClose={onClose}><QueryView query={query}>{() => null}</QueryView></Modal>;
}
