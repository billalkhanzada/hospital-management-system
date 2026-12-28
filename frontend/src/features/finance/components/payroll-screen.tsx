"use client";
import { useText } from "@/i18n/use-text";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import * as Yup from "yup";
import { TextField } from "@/components/forms/fields";
import { FormDialog } from "@/components/forms/form-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DataTable, type Column } from "@/components/ui/data-table";
import { PageHeader, Panel } from "@/components/ui/panel";
import { EmptyState, QueryView } from "@/components/ui/states";
import { Tabs } from "@/components/ui/tabs";
import { KEYS } from "@/constants/query-keys";
import { useCurrentUser } from "@/features/auth/hooks";
import { useSave } from "@/hooks/use-save";
import { formatDay, formatMoney, fullName, localDay } from "@/utils/format";
import { money, numberIn } from "@/utils/validation";
import * as service from "../service";

const TABS = [{ id: "months", label: "Months" }, { id: "people", label: "Salaries and commission" }] as const;

// Salaries and doctor commission. Money is paid outside the system and recorded here.
export function PayrollScreen() {
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("months");
  return <><PageHeader title="Payroll" description="Commission is a percent of what patients paid for the doctor's own appointments." /><Tabs label="Payroll" tabs={[...TABS]} active={tab} onChange={setTab}>{tab === "months" ? <Months /> : <People />}</Tabs></>;
}

function Months() {
  const { currency, timezone } = useCurrentUser().organization;
  const [isPreparing, setIsPreparing] = useState(false);
  const query = useQuery({ queryKey: [KEYS.payroll], queryFn: service.fetchPayroll });
  const lastMonth = new Date(`${localDay(new Date(), timezone).slice(0, 7)}-01T00:00:00Z`);
  lastMonth.setUTCMonth(lastMonth.getUTCMonth() - 1);
  return (
    <>
      <div className="mb-4"><Button onClick={() => setIsPreparing(true)}>Prepare a month</Button></div>
      <QueryView query={query} isEmpty={(rows) => !rows.length} empty={<Panel flush><EmptyState title="No payroll yet" /></Panel>}>{(rows) => <div className="space-y-5">{rows.map((run) => <Month key={run.id} run={run} currency={currency} />)}</div>}</QueryView>
      {isPreparing && (
        <FormDialog title="Prepare payroll" width="sm" initialValues={{ month: lastMonth.toISOString().slice(0, 7) }} schema={Yup.object({ month: Yup.string().matches(/^\d{4}-\d{2}$/, "Use the form 2026-12").required("Month is required") })} save={({ month }) => service.preparePayroll(month)} refresh={[KEYS.payroll]} success="Payroll prepared" submitLabel="Prepare" onClose={() => setIsPreparing(false)}>
          {() => <TextField name="month" label="Month" type="month" required />}
        </FormDialog>
      )}
    </>
  );
}

function Month({ run, currency }: { run: service.PayrollRun; currency: string }) {
  const { say } = useText();
  const [dialog, setDialog] = useState<"adjust" | "pay" | "delete" | null>(null);
  const close = (): void => setDialog(null);
  const pay = useSave({ save: service.payPayroll, refresh: [KEYS.payroll, KEYS.reports], success: "Payroll marked as paid" });
  const remove = useSave({ save: service.deletePayroll, refresh: [KEYS.payroll], success: "Draft deleted" });
  const show = (value: string): string => formatMoney(value, currency);
  const isDraft = run.status === "DRAFT";
  const columns: Column<service.PayrollLine>[] = [
    { label: "Name", hideLabelOnMobile: true, render: (line) => <span className="font-semibold">{line.name}</span> }, { label: "Salary", align: "right", render: (line) => show(line.salary) }, { label: "Commission", align: "right", render: (line) => <>{show(line.commission)}{Number(line.commissionPercent) > 0 && <span className="block text-sm text-ink-soft">{Number(line.commissionPercent)}{say("% of")}{" "}{show(line.commissionBase)}</span>}</> }, { label: "Correction", align: "right", render: (line) => show(line.adjustment) }, { label: "Total", align: "right", render: (line) => <strong>{show(line.total)}</strong> },
  ];
  const actions = <span className="flex flex-wrap items-center gap-2"><strong>{show(run.total)}</strong>{isDraft ? <><Button size="sm" variant="quiet" onClick={() => setDialog("delete")}>Delete draft</Button><Button size="sm" variant="secondary" onClick={() => setDialog("adjust")}>Add corrections</Button><Button size="sm" onClick={() => setDialog("pay")}>Mark as paid</Button></> : <Badge tone="good">{`Paid ${formatDay(run.paidAt)}`}</Badge>}</span>;
  const title = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${run.month}-01T00:00:00Z`));
  return (
    <Panel title={title} actions={actions} flush>
      <DataTable caption={title} rows={run.lines} columns={columns} rowKey={(line) => line.userId} />
      {dialog === "adjust" && (
        <FormDialog title="Add corrections" width="sm" initialValues={{ amounts: run.lines.map((line) => line.adjustment) }} schema={Yup.object({ amounts: Yup.array().of(Yup.string().trim().matches(/^-?\d{1,9}(\.\d{1,2})?$/, "Enter an amount such as 500 or -500").required("Enter 0 if nothing changes")) })} save={({ amounts }) => service.saveAdjustments({ id: run.id, lines: run.lines.map((line, index) => ({ userId: line.userId, adjustment: amounts[index] ?? "0" })) })} refresh={[KEYS.payroll]} success="Corrections saved" submitLabel="Save corrections" onClose={close}>
          {() => <>{run.lines.map((line, index) => <TextField key={line.userId} name={`amounts.${index}`} label={line.name} required />)}</>}
        </FormDialog>
      )}
      {dialog === "pay" && <ConfirmDialog title={`Mark ${title} as paid?`} confirmLabel="Mark as paid" isLoading={pay.isPending} onClose={close} onConfirm={() => pay.mutate(run.id, { onSettled: close })}>Pay your staff first. This only records it, and the month can no longer change.</ConfirmDialog>}
      {dialog === "delete" && <ConfirmDialog title="Delete this draft?" confirmLabel="Delete draft" isDanger isLoading={remove.isPending} onClose={close} onConfirm={() => remove.mutate(run.id, { onSettled: close })}>You can prepare the month again.</ConfirmDialog>}
    </Panel>
  );
}

function People() {
  const { currency } = useCurrentUser().organization;
  const [editing, setEditing] = useState<service.PaidPerson | null>(null);
  const query = useQuery({ queryKey: [KEYS.payroll, "people"], queryFn: service.fetchPaidPeople });
  const columns: Column<service.PaidPerson>[] = [
    { label: "Name", hideLabelOnMobile: true, render: (row) => <><span className="font-semibold">{fullName(row)}</span><span className="block text-sm text-ink-soft">{row.staffProfile?.jobTitle}</span></> }, { label: "Monthly salary", align: "right", render: (row) => formatMoney(row.staffProfile?.monthlySalary ?? "0", currency) }, { label: "Commission", align: "right", render: (row) => (row.doctor ? `${Number(row.doctor.commissionPercent)}%` : "-") },
    { label: "Change", align: "right", render: (row) => <Button size="sm" variant="secondary" aria-label={`Edit pay of ${fullName(row)}`} onClick={() => setEditing(row)}>Edit</Button> },
  ];
  return (
    <Panel flush>
      <QueryView query={query}>{(rows) => <DataTable caption="Salaries" rows={rows} columns={columns} rowKey={(row) => row.id} />}</QueryView>
      {editing && (
        <FormDialog title={`Pay of ${fullName(editing)}`} width="sm" initialValues={{ monthlySalary: Number(editing.staffProfile?.monthlySalary ?? 0).toFixed(2), commissionPercent: String(Number(editing.doctor?.commissionPercent ?? 0)) }} schema={Yup.object({ monthlySalary: money("Monthly salary"), commissionPercent: numberIn("Commission", 0, 100, false).required("Commission is required") })} save={(values) => service.savePay({ id: editing.id, ...values })} refresh={[KEYS.payroll]} success="Pay saved" submitLabel="Save pay" onClose={() => setEditing(null)}>
          {() => <><TextField name="monthlySalary" label={`Monthly salary (${currency})`} inputMode="decimal" required />{editing.doctor && <TextField name="commissionPercent" label="Commission percent" inputMode="decimal" required />}</>}
        </FormDialog>
      )}
    </Panel>
  );
}
