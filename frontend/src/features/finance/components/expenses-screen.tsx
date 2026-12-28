"use client";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import * as Yup from "yup";
import { SelectField, TextField } from "@/components/forms/fields";
import { FormDialog } from "@/components/forms/form-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { controlClass } from "@/components/ui/control";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Pagination } from "@/components/ui/pagination";
import { PageHeader, Panel } from "@/components/ui/panel";
import { Select } from "@/components/ui/select";
import { EmptyState, QueryView } from "@/components/ui/states";
import { toOptions } from "@/constants/labels";
import { KEYS } from "@/constants/query-keys";
import { useActiveLocation, useCurrentUser } from "@/features/auth/hooks";
import { useFilters } from "@/hooks/use-filters";
import { useSave } from "@/hooks/use-save";
import { useText } from "@/i18n/use-text";
import { cn } from "@/utils/cn";
import { formatDay, formatMoney, localDay } from "@/utils/format";
import { chosen, positiveMoney, required } from "@/utils/validation";
import { addExpense, EXPENSE_LABELS, fetchExpenses, voidExpense, type Expense } from "../service";

const schema = Yup.object({ locationId: chosen("Location"), category: chosen("Category"), description: required("Description", 190), amount: positiveMoney("Amount"), spentOn: chosen("Date") });

export function ExpensesScreen() {
  const { say } = useText();
  const { locationId, locations, timezone } = useActiveLocation();
  const { currency } = useCurrentUser().organization;
  const today = localDay(new Date(), timezone);
  const [isAdding, setIsAdding] = useState(false);
  const [voiding, setVoiding] = useState<Expense | null>(null);
  const { filters, setFilter, setPage } = useFilters({ from: `${today.slice(0, 8)}01`, to: today, category: "" });
  const params = { ...filters, locationId };
  const query = useQuery({ queryKey: [KEYS.expenses, params], queryFn: () => fetchExpenses(params) });
  const remove = useSave({ save: voidExpense, refresh: [KEYS.expenses, KEYS.reports], success: "Expense voided" });
  const columns: Column<Expense>[] = [
    { label: "Description", hideLabelOnMobile: true, render: (row) => <span className={cn("font-semibold", row.voidedAt && "text-ink-faint line-through")}>{row.description}</span> }, { label: "Category", render: (row) => say(EXPENSE_LABELS[row.category as keyof typeof EXPENSE_LABELS]) }, { label: "Location", render: (row) => row.location.name }, { label: "Date", render: (row) => formatDay(row.spentOn) }, { label: "Amount", align: "right", render: (row) => formatMoney(row.amount, currency) },
    { label: "Change", align: "right", render: (row) => (row.voidedAt ? <Badge>Void</Badge> : <Button size="sm" variant="quiet" aria-label={`Void ${row.description}`} onClick={() => setVoiding(row)}>Void</Button>) },
  ];
  return (
    <>
      <PageHeader title="Expenses" description="Rent, supplies and other costs. The profit report uses them." actions={<Button onClick={() => setIsAdding(true)}>Add expense</Button>} />
      <div className="mb-4 grid gap-2 sm:flex sm:items-end">
        <label className="text-sm font-semibold">{say("From")}<input type="date" value={filters.from} max={filters.to} onChange={(event) => setFilter({ from: event.target.value })} className={cn(controlClass, "mt-1.5 h-10 font-normal sm:w-44")} /></label>
        <label className="text-sm font-semibold">{say("To")}<input type="date" value={filters.to} min={filters.from} onChange={(event) => setFilter({ to: event.target.value })} className={cn(controlClass, "mt-1.5 h-10 font-normal sm:w-44")} /></label>
        <Select aria-label="Category" value={filters.category} onChange={(event) => setFilter({ category: event.target.value })} options={toOptions(EXPENSE_LABELS)} placeholder="Every category" className="sm:w-48" />
      </div>
      <Panel flush>
        <QueryView query={query} isEmpty={(data) => !data.items.length} empty={<EmptyState title="No expenses in this period" />}>
          {(data) => <><p className="border-b border-line px-5 py-4 font-bold">{say("Total")} {formatMoney(data.sum, currency)}</p><DataTable caption="Expenses" rows={data.items} columns={columns} rowKey={(row) => row.id} /><Pagination data={data} onPage={setPage} /></>}
        </QueryView>
      </Panel>
      {isAdding && (
        <FormDialog title="Add expense" initialValues={{ locationId: locationId ?? "", category: "", description: "", amount: "", spentOn: today }} schema={schema} save={addExpense} refresh={[KEYS.expenses, KEYS.reports]} success="Expense added" submitLabel="Add expense" onClose={() => setIsAdding(false)}>
          {() => <><TextField name="description" label="Description" required /><div className="grid gap-4 sm:grid-cols-2"><SelectField name="category" label="Category" required placeholder="Choose" options={toOptions(EXPENSE_LABELS)} /><SelectField name="locationId" label="Location" required placeholder="Choose a location" options={locations.map((item) => ({ value: item.id, label: item.name }))} /><TextField name="amount" label={`${say("Amount")} (${currency})`} inputMode="decimal" required /><TextField name="spentOn" label="Date" type="date" required max={today} /></div></>}
        </FormDialog>
      )}
      {voiding && <ConfirmDialog title="Void this expense?" confirmLabel="Void expense" isDanger isLoading={remove.isPending} onClose={() => setVoiding(null)} onConfirm={() => remove.mutate(voiding.id, { onSettled: () => setVoiding(null) })}>It stays on record but no longer counts in totals.</ConfirmDialog>}
    </>
  );
}
