"use client";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { SelectField, TextField } from "@/components/forms/fields";
import { FormDialog } from "@/components/forms/form-dialog";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Facts, Panel } from "@/components/ui/panel";
import { EmptyState, QueryView } from "@/components/ui/states";
import { toOptions } from "@/constants/labels";
import { KEYS } from "@/constants/query-keys";
import { useText } from "@/i18n/use-text";
import { toast } from "@/stores/toast-store";
import { formatDay, fullName } from "@/utils/format";
import { planSettingsSchema, welcomeSchema } from "../schema";
import { CLINIC_LABELS, CLINIC_TONES, fetchAllPlans, fetchClinic, saveClinicPlan, sendWelcome, type Branch, type ClinicDetail } from "../service";
import { CheckedEmailField } from "./checked-email-field";
import { ClinicMark } from "./clinic-mark";

type Open = "PLAN" | "WELCOME" | null;

// One clinic for the product owner: contact, admin, plan and branches. Patient records never appear here.
export function ClinicScreen({ id }: { id: string }) {
  const [open, setOpen] = useState<Open>(null);
  const query = useQuery({ queryKey: [KEYS.platform, "clinic", id], queryFn: () => fetchClinic(id), placeholderData: undefined });
  return (
    <QueryView query={query}>
      {(clinic) => (
        <>
          <header className="mb-6 flex flex-wrap items-center gap-4">
            <ClinicMark clinic={clinic} isLarge />
            <div className="min-w-0 grow"><h1 className="text-[1.75rem] leading-tight font-bold tracking-[-0.02em] break-words">{clinic.name}</h1><p className="mt-1 flex flex-wrap items-center gap-2 text-ink-soft"><Badge tone={CLINIC_TONES[clinic.status]}>{CLINIC_LABELS[clinic.status]}</Badge>{clinic.city}</p></div>
            <ButtonLink href={`/clinics/${id}/edit`} variant="secondary">Edit details</ButtonLink>
          </header>
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <div className="space-y-5">
              <Panel title="Contact"><Facts items={[["Phone", clinic.phone], ["WhatsApp number", clinic.whatsapp], ["Contact email", clinic.email], ["Website", clinic.website], ["Address", [clinic.address, clinic.city].filter(Boolean).join(", ")], ["Licence number", clinic.licenseNumber], ["NTN", clinic.taxNumber], ["Joined", formatDay(clinic.createdAt)]]} /></Panel>
              <Branches branches={clinic.branches} />
            </div>
            <div className="space-y-5"><AdminPanel clinic={clinic} onSend={() => setOpen("WELCOME")} /><PlanPanel clinic={clinic} onChange={() => setOpen("PLAN")} /></div>
          </div>
          {open === "PLAN" && <PlanDialog clinic={clinic} onClose={() => setOpen(null)} />}
          {open === "WELCOME" && <WelcomeDialog clinic={clinic} onClose={() => setOpen(null)} />}
        </>
      )}
    </QueryView>
  );
}

function Branches({ branches }: { branches: Branch[] }) {
  const { say } = useText();
  return (
    <Panel title="Branches" flush>
      {branches.length ? (
        <ul className="divide-y divide-line">{branches.map((branch) => <li key={branch.id} className="flex items-center justify-between gap-4 px-4 py-3 sm:px-5"><div className="min-w-0"><p className="font-semibold">{branch.name}</p><p className="text-sm text-ink-soft">{[branch.address, branch.city, branch.phone].filter(Boolean).join(", ")}</p></div>{!branch.isActive && <Badge>{say("Inactive")}</Badge>}</li>)}</ul>
      ) : <EmptyState title="No branches yet">The admin adds them after the first sign-in.</EmptyState>}
    </Panel>
  );
}

function AdminPanel({ clinic: { admin }, onSend }: { clinic: ClinicDetail; onSend: () => void }) {
  const { say } = useText();
  if (!admin) return <Panel title="Admin"><p className="text-ink-soft">{say("This clinic has no admin account.")}</p></Panel>;
  const isWaiting = admin.mustChangePassword;
  return (
    <Panel title="Admin" actions={<Badge tone={isWaiting ? "warn" : "good"}>{isWaiting ? "Waiting for first sign-in" : "Uses own password"}</Badge>}>
      <p className="font-semibold">{fullName(admin)}</p>
      <p className="break-words text-ink-soft">{admin.email}</p>{admin.phone && <p className="text-ink-soft">{admin.phone}</p>}
      {admin.lastLoginAt && <p className="mt-2 text-sm text-ink-soft">{say("Last sign-in")} {formatDay(admin.lastLoginAt)}</p>}
      {isWaiting && <><p className="mt-3 text-sm text-ink-soft">{say("The first password works until")} {admin.firstPasswordUntil && formatDay(admin.firstPasswordUntil)}.</p><Button size="sm" variant="secondary" className="mt-3" onClick={onSend}>Send a new password</Button></>}
    </Panel>
  );
}

function PlanPanel({ clinic, onChange }: { clinic: ClinicDetail; onChange: () => void }) {
  return (
    <Panel title="Plan" actions={<Button size="sm" variant="secondary" onClick={onChange}>Change plan</Button>}>
      <Facts items={[["Plan", clinic.planKey ?? "No limit"], ["Status", CLINIC_LABELS[clinic.status]], ...(clinic.trialEndsAt ? [["Trial ends", formatDay(clinic.trialEndsAt)] as [string, string]] : []), ["Branches", String(clinic._count.locations)], ["Staff", String(clinic._count.users)], ["Patients", String(clinic._count.patients)]]} />
    </Panel>
  );
}

function PlanDialog({ clinic, onClose }: { clinic: ClinicDetail; onClose: () => void }) {
  const { data: plans = [] } = useQuery({ queryKey: [KEYS.platform, "plans"], queryFn: fetchAllPlans });
  return (
    <FormDialog title="Change plan" width="sm" initialValues={{ status: clinic.status as string, planKey: clinic.planKey ?? "", trialEndsOn: clinic.trialEndsAt?.slice(0, 10) ?? "" }} schema={planSettingsSchema} save={(values) => saveClinicPlan({ id: clinic.id, ...values })} refresh={[KEYS.platform]} success="Clinic saved" submitLabel="Save plan" onClose={onClose}>
      {(form) => <><SelectField name="status" label="Status" required options={toOptions(CLINIC_LABELS)} hint="A suspended clinic can read its records but not change them" /><SelectField name="planKey" label="Plan" placeholder="No limit" options={plans.map((plan) => ({ value: plan.key, label: plan.name }))} />{form.values.status === "TRIAL" && <TextField name="trialEndsOn" label="Trial ends" type="date" required />}</>}
    </FormDialog>
  );
}

function WelcomeDialog({ clinic, onClose }: { clinic: ClinicDetail; onClose: () => void }) {
  const { say } = useText();
  const send = async (values: { email: string }): Promise<void> => {
    const { isEmailSent } = await sendWelcome({ id: clinic.id, ...values });
    if (isEmailSent) toast.success("A new first password was sent.");
    else toast.error("The email could not be sent. Check the email settings.");
  };
  return (
    <FormDialog title="Send a new password" width="sm" initialValues={{ email: clinic.admin?.email ?? "" }} schema={welcomeSchema} save={send} refresh={[KEYS.platform]} success="" submitLabel="Send email" onClose={onClose}>
      {() => <><p className="text-ink-soft">{say("The earlier password stops working. Correct the address here if it was wrong.")}</p><CheckedEmailField name="email" label="Admin email" /></>}
    </FormDialog>
  );
}
