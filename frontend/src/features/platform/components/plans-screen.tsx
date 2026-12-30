"use client";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import * as Yup from "yup";
import { CheckboxField, SelectField, TextField } from "@/components/forms/fields";
import { FormDialog } from "@/components/forms/form-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataTable, type Column } from "@/components/ui/data-table";
import { PageHeader, Panel } from "@/components/ui/panel";
import { EmptyState, QueryView } from "@/components/ui/states";
import { KEYS } from "@/constants/query-keys";
import { CURRENCIES } from "@/constants/timezones";
import { formatMoney } from "@/utils/format";
import { chosen, money, numberIn, required } from "@/utils/validation";
import { fetchAllPlans, savePlan, type FullPlan } from "../service";

const planSchema = Yup.object({ key: required("Key", 40).matches(/^[a-z0-9-]{2,40}$/, "Use small letters, numbers or dashes"), name: required("Name", 80), monthlyPrice: money("Price"), currency: chosen("Currency"), maxStaff: numberIn("Staff accounts", 1, 10_000).required("Staff accounts is required"), maxLocations: numberIn("Locations", 1, 1000).required("Locations is required") });

// What clinics can buy, with the limits of each plan.
export function PlansScreen() {
  const [editing, setEditing] = useState<FullPlan | "new" | null>(null);
  const query = useQuery({ queryKey: [KEYS.platform, "plans"], queryFn: fetchAllPlans });
  const plan = editing === "new" ? undefined : (editing ?? undefined);
  const columns: Column<FullPlan>[] = [
    { label: "Plan", hideLabelOnMobile: true, render: (row) => <span className="font-semibold">{row.name}</span> }, { label: "A month", render: (row) => formatMoney(row.monthlyPrice, row.currency) }, { label: "Staff", render: (row) => row.maxStaff }, { label: "Locations", render: (row) => row.maxLocations },
    { label: "Status", render: (row) => <Badge tone={row.isActive ? "good" : "neutral"}>{row.isActive ? "On sale" : "Hidden"}</Badge> }, { label: "Actions", render: (row) => <Button size="sm" variant="secondary" aria-label={`Edit ${row.name}`} onClick={() => setEditing(row)}>Edit</Button> },
  ];
  return (
    <>
      <PageHeader title="Plans" actions={<Button onClick={() => setEditing("new")}>New plan</Button>} />
      <Panel flush>
      <QueryView query={query} isEmpty={(rows) => !rows.length} empty={<EmptyState title="No plans yet" />}>{(rows) => <DataTable caption="Plans" rows={rows} columns={columns} rowKey={(row) => row.key} />}</QueryView></Panel>
      {editing && (
        <FormDialog title={plan ? "Edit plan" : "New plan"} initialValues={{ key: plan?.key ?? "", name: plan?.name ?? "", monthlyPrice: plan ? Number(plan.monthlyPrice).toFixed(2) : "", currency: plan?.currency ?? "PKR", maxStaff: String(plan?.maxStaff ?? ""), maxLocations: String(plan?.maxLocations ?? ""), isActive: plan?.isActive ?? true }} schema={planSchema} save={savePlan} refresh={[KEYS.platform, KEYS.subscription]} success="Plan saved" submitLabel="Save plan" onClose={() => setEditing(null)}>
          {() => <div className="grid gap-4 sm:grid-cols-2"><TextField name="name" label="Name" required /><TextField name="key" label="Key" required disabled={Boolean(plan)} hint="Short name, never changes" /><TextField name="monthlyPrice" label="Price a month" inputMode="decimal" required /><SelectField name="currency" label="Currency" required options={CURRENCIES} /><TextField name="maxStaff" label="Staff accounts" inputMode="numeric" required /><TextField name="maxLocations" label="Locations" inputMode="numeric" required /><CheckboxField name="isActive" label="On sale" /></div>}
        </FormDialog>
      )}
    </>
  );
}
