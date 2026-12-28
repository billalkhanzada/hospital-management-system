"use client";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import * as Yup from "yup";
import { CheckboxField, SelectField, TextField } from "@/components/forms/fields";
import { FormDialog } from "@/components/forms/form-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Pagination } from "@/components/ui/pagination";
import { PageHeader, Panel } from "@/components/ui/panel";
import { SearchField } from "@/components/ui/search-field";
import { Select } from "@/components/ui/select";
import { EmptyState, QueryView } from "@/components/ui/states";
import { Tabs } from "@/components/ui/tabs";
import { toOptions } from "@/constants/labels";
import { KEYS } from "@/constants/query-keys";
import { CURRENCIES } from "@/constants/timezones";
import { useCurrentUser } from "@/features/auth/hooks";
import { useFilters } from "@/hooks/use-filters";
import { formatDay, formatMoney } from "@/utils/format";
import { chosen, money, numberIn, optional, required } from "@/utils/validation";
import { CLINIC_LABELS, CLINIC_TONES, fetchAllPlans, fetchClinics, saveClinic, savePlan, type Clinic, type FullPlan } from "../service";

type TabId = "clinics" | "plans";
const TABS: { id: TabId; label: string }[] = [{ id: "clinics", label: "Clinics" }, { id: "plans", label: "Plans" }];

// For the people who run the platform. It shows counts, never patient records.
export function PlatformScreen() {
  const { isPlatformAdmin } = useCurrentUser();
  const [tab, setTab] = useState<TabId>("clinics");
  if (!isPlatformAdmin) return <Panel><EmptyState title="This page is for platform staff" /></Panel>;
  return <><PageHeader title="Platform" /><Tabs label="Platform" tabs={TABS} active={tab} onChange={setTab}>{tab === "clinics" ? <ClinicsView /> : <PlansView />}</Tabs></>;
}

function ClinicsView() {
  const [editing, setEditing] = useState<Clinic | null>(null);
  const { filters, setFilter, setPage } = useFilters({ search: "", status: "" });
  const query = useQuery({ queryKey: [KEYS.platform, "clinics", filters], queryFn: ({ signal }) => fetchClinics(filters, signal) });
  const columns: Column<Clinic>[] = [
    { label: "Clinic", hideLabelOnMobile: true, render: (row) => <span className="font-semibold">{row.name}</span> }, { label: "Status", render: (row) => <Badge tone={CLINIC_TONES[row.status]}>{CLINIC_LABELS[row.status]}</Badge> }, { label: "Plan", render: (row) => row.planKey ?? "None" },
    { label: "Trial ends", render: (row) => (row.trialEndsAt ? formatDay(row.trialEndsAt) : "") }, { label: "Staff", render: (row) => row._count.users }, { label: "Locations", render: (row) => row._count.locations }, { label: "Patients", render: (row) => row._count.patients }, { label: "Joined", render: (row) => formatDay(row.createdAt) },
    { label: "Actions", render: (row) => <Button size="sm" variant="secondary" aria-label={`Change ${row.name}`} onClick={() => setEditing(row)}>Change</Button> },
  ];
  return (
    <>
      <div className="mb-4 grid gap-2 sm:flex"><SearchField label="Search clinics" onSearch={(search) => setFilter({ search })} className="sm:w-72" /><Select aria-label="Status" value={filters.status} onChange={(event) => setFilter({ status: event.target.value })} options={toOptions(CLINIC_LABELS)} placeholder="Any status" className="sm:w-44" /></div>
      <Panel flush><QueryView query={query} isEmpty={(data) => !data.items.length} empty={<EmptyState title="No clinics match" />}>{(data) => <><DataTable caption="Clinics" rows={data.items} columns={columns} rowKey={(row) => row.id} /><Pagination data={data} onPage={setPage} /></>}</QueryView></Panel>
      {editing && <ClinicDialog clinic={editing} onClose={() => setEditing(null)} />}
    </>
  );
}

const clinicSchema = Yup.object({ status: chosen("Status"), trialEndsOn: Yup.string().when("status", { is: "TRIAL", then: () => chosen("Trial end") }) });

function ClinicDialog({ clinic, onClose }: { clinic: Clinic; onClose: () => void }) {
  const { data: plans = [] } = useQuery({ queryKey: [KEYS.platform, "plans"], queryFn: fetchAllPlans });
  return (
    <FormDialog title={clinic.name} width="sm" initialValues={{ status: clinic.status as string, planKey: clinic.planKey ?? "", trialEndsOn: clinic.trialEndsAt?.slice(0, 10) ?? "" }} schema={clinicSchema} save={(values) => saveClinic({ id: clinic.id, ...values })} refresh={[KEYS.platform, KEYS.subscription, KEYS.me]} success="Clinic saved" submitLabel="Save clinic" onClose={onClose}>
      {(form) => <><SelectField name="status" label="Status" required options={toOptions(CLINIC_LABELS)} hint="A suspended clinic can read its records but not change them" /><SelectField name="planKey" label="Plan" placeholder="No plan" options={plans.map((plan) => ({ value: plan.key, label: plan.name }))} />{form.values.status === "TRIAL" && <TextField name="trialEndsOn" label="Trial ends" type="date" required />}</>}
    </FormDialog>
  );
}

const planSchema = Yup.object({ key: required("Key", 40).matches(/^[a-z0-9-]{2,40}$/, "Use small letters, numbers or dashes"), name: required("Name", 80), monthlyPrice: money("Price"), currency: chosen("Currency"), maxStaff: numberIn("Staff accounts", 1, 10_000).required("Staff accounts is required"), maxLocations: numberIn("Locations", 1, 1000).required("Locations is required"), stripePriceId: optional("Stripe price", 80) });

function PlansView() {
  const [editing, setEditing] = useState<FullPlan | "new" | null>(null);
  const query = useQuery({ queryKey: [KEYS.platform, "plans"], queryFn: fetchAllPlans });
  const plan = editing === "new" ? undefined : (editing ?? undefined);
  const columns: Column<FullPlan>[] = [
    { label: "Plan", hideLabelOnMobile: true, render: (row) => <span className="font-semibold">{row.name}</span> }, { label: "A month", render: (row) => formatMoney(row.monthlyPrice, row.currency) }, { label: "Staff", render: (row) => row.maxStaff }, { label: "Locations", render: (row) => row.maxLocations },
    { label: "Status", render: (row) => <Badge tone={row.isActive ? "good" : "neutral"}>{row.isActive ? "On sale" : "Hidden"}</Badge> }, { label: "Actions", render: (row) => <Button size="sm" variant="secondary" aria-label={`Edit ${row.name}`} onClick={() => setEditing(row)}>Edit</Button> },
  ];
  return (
    <Panel title="Plans" flush actions={<Button size="sm" onClick={() => setEditing("new")}>New plan</Button>}>
      <QueryView query={query} isEmpty={(rows) => !rows.length} empty={<EmptyState title="No plans yet" />}>{(rows) => <DataTable caption="Plans" rows={rows} columns={columns} rowKey={(row) => row.key} />}</QueryView>
      {editing && (
        <FormDialog title={plan ? "Edit plan" : "New plan"} initialValues={{ key: plan?.key ?? "", name: plan?.name ?? "", monthlyPrice: plan ? Number(plan.monthlyPrice).toFixed(2) : "", currency: plan?.currency ?? "PKR", maxStaff: String(plan?.maxStaff ?? ""), maxLocations: String(plan?.maxLocations ?? ""), stripePriceId: plan?.stripePriceId ?? "", isActive: plan?.isActive ?? true }} schema={planSchema} save={savePlan} refresh={[KEYS.platform, KEYS.subscription]} success="Plan saved" submitLabel="Save plan" onClose={() => setEditing(null)}>
          {() => <div className="grid gap-4 sm:grid-cols-2"><TextField name="name" label="Name" required /><TextField name="key" label="Key" required disabled={Boolean(plan)} hint="Short name, never changes" /><TextField name="monthlyPrice" label="Price a month" inputMode="decimal" required /><SelectField name="currency" label="Currency" required options={CURRENCIES} /><TextField name="maxStaff" label="Staff accounts" inputMode="numeric" required /><TextField name="maxLocations" label="Locations" inputMode="numeric" required /><TextField name="stripePriceId" label="Stripe price" hint="Starts with price_" /><CheckboxField name="isActive" label="On sale" /></div>}
        </FormDialog>
      )}
    </Panel>
  );
}
