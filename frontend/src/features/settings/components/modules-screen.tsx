"use client";
import { Button } from "@/components/ui/button";
import { PageHeader, Panel } from "@/components/ui/panel";
import { KEYS } from "@/constants/query-keys";
import { useCurrentUser } from "@/features/auth/hooks";
import { useSave } from "@/hooks/use-save";
import { useText } from "@/i18n/use-text";
import type { ModuleKey } from "@/types/api";
import { saveModules } from "../service";

const PARTS: { key: ModuleKey; name: string; text: string }[] = [
  { key: "scheduling", name: "Scheduling", text: "Calendar, visit types, rooms and booking" }, { key: "intake", name: "Intake forms", text: "Forms patients fill in before a visit" }, { key: "portal", name: "Patient portal", text: "Patient sign-in and secure messages" },
  { key: "tasks", name: "Tasks", text: "Task lists and visit steps" }, { key: "records", name: "Patient record", text: "Visits, notes, prescriptions and orders" }, { key: "billingCheck", name: "Billing check", text: "Codes, checks and the export for billing" },
  { key: "authorizations", name: "Insurance approvals", text: "Approval requests and warnings" }, { key: "reports", name: "Reports", text: "Reports and location comparison" }, { key: "followUps", name: "Follow-ups", text: "Waiting list, recalls and messages" },
  { key: "invoices", name: "Invoices", text: "Invoices, payments, services and claims" }, { key: "finance", name: "Expenses and payroll", text: "Clinic costs and salaries" }, { key: "labs", name: "Lab", text: "Lab orders and dental lab cases" }, { key: "stock", name: "Stock", text: "Supplies and stock levels" },
];

// Turns parts of the product on or off for this clinic group. Data stays stored.
export function ModulesScreen() {
  const { say } = useText();
  const { modulesOff } = useCurrentUser();
  const save = useSave({ save: saveModules, refresh: [KEYS.me], success: "Saved" });
  const toggle = (key: ModuleKey): void => save.mutate(modulesOff.includes(key) ? modulesOff.filter((item) => item !== key) : [...modulesOff, key]);
  return (
    <>
      <PageHeader title="Product parts" description="Turn off what this clinic group does not use. Nothing is deleted, and it can come back at any time." />
      <Panel flush>
        <ul className="divide-y divide-line">
          {PARTS.map(({ key, name, text }) => {
            const isOn = !modulesOff.includes(key);
            return <li key={key} className="flex items-center justify-between gap-4 px-4 py-3.5 sm:px-5"><div><p className="font-semibold">{say(name)}</p><p className="text-sm text-ink-soft">{say(text)}</p></div><Button role="switch" aria-checked={isOn} aria-label={name} size="sm" variant={isOn ? "primary" : "secondary"} disabled={save.isPending} onClick={() => toggle(key)}>{isOn ? "On" : "Off"}</Button></li>;
          })}
        </ul>
      </Panel>
    </>
  );
}
