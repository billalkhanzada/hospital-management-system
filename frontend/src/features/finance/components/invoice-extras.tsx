"use client";
import { useQuery } from "@tanstack/react-query";
import { FieldArray } from "formik";
import { X } from "@/components/ui/icons";
import { useState } from "react";
import * as Yup from "yup";
import { SelectField, TextField } from "@/components/forms/fields";
import { FormDialog } from "@/components/forms/form-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { QueryView } from "@/components/ui/states";
import { KEYS } from "@/constants/query-keys";
import { useActiveLocation, usePermissions } from "@/features/auth/hooks";
import type { Invoice } from "@/features/billing/types";
import { useText } from "@/i18n/use-text";
import { addDays, formatDay, formatMoney, localDay } from "@/utils/format";
import { chosen, positiveMoney } from "@/utils/validation";
import * as service from "../service";

type ExtrasProps = { invoice: Invoice; currency: string };
type DialogProps = ExtrasProps & { onClose: () => void };
const REFRESH = [KEYS.invoices, KEYS.claims, KEYS.credit, KEYS.dashboard, KEYS.reports];

// Installments, insurance claims, advance money and wallet transfers of one invoice.
export function InvoiceExtras({ invoice, currency }: ExtrasProps) {
  const { say } = useText();
  const { can } = usePermissions();
  const [dialog, setDialog] = useState<"parts" | "credit" | "claim" | null>(null);
  const isOwed = invoice.status !== "VOID" && Number(invoice.balance) > 0;
  const extras = useQuery({ queryKey: [KEYS.invoices, invoice.id, "extras"], queryFn: () => service.fetchExtras(invoice.id) });
  const { data: credit } = useQuery({ queryKey: [KEYS.credit, invoice.patient.id], queryFn: () => service.fetchCredit(invoice.patient.id), enabled: isOwed });
  const canUseCredit = isOwed && can("billing.update") && Number(credit?.balance) > 0;
  const close = (): void => setDialog(null);
  const show = (value: string): string => formatMoney(value, currency);
  return (
    <div className="no-print space-y-5">
      {canUseCredit && <Panel title="Advance payment"><div className="flex items-center justify-between gap-4"><p>{say("Available")}: <strong>{show(credit?.balance ?? "0")}</strong></p><Button size="sm" onClick={() => setDialog("credit")}>Use advance</Button></div></Panel>}
      <Panel title="Installments" actions={isOwed && can("billing.update") && <Button size="sm" variant="secondary" onClick={() => setDialog("parts")}>Plan installments</Button>}>
        <QueryView query={extras} isEmpty={(data) => !data.installments.length} empty={<p className="text-ink-soft">{say("The whole amount is due at once.")}</p>}>{(data) => <ul className="space-y-2">{data.installments.map((part) => <li key={part.id} className="flex justify-between gap-4"><span>{formatDay(part.dueOn)}</span><span className="font-semibold">{show(part.amount)}</span></li>)}</ul>}</QueryView>
      </Panel>
      <Panel title="Insurance claims" actions={isOwed && can("insurance.manage") && <Button size="sm" variant="secondary" onClick={() => setDialog("claim")}>New claim</Button>}>
        <QueryView query={extras} isEmpty={(data) => !data.claims.length} empty={<p className="text-ink-soft">{say("No claims for this invoice.")}</p>}>{(data) => <ul className="space-y-3">{data.claims.map((claim) => <li key={claim.id} className="flex items-start justify-between gap-4"><span><span className="font-semibold">{claim.insurer.name}</span><span className="block text-sm text-ink-soft">{claim.policyNumber}, {show(claim.amount)}</span></span><Badge tone={service.CLAIM_TONES[claim.status]}>{service.CLAIM_LABELS[claim.status]}</Badge></li>)}</ul>}</QueryView>
      </Panel>
      {Boolean(extras.data?.transfers.length) && <Panel title="Wallet transfers"><ul className="space-y-3">{extras.data?.transfers.map((row) => <li key={row.id} className="flex items-start justify-between gap-4"><span><span className="font-semibold">{show(row.amount)}</span><span className="block text-sm text-ink-soft">{row.reference}, {formatDay(row.createdAt)}</span></span><Badge tone={row.status === "CONFIRMED" ? "good" : row.status === "REJECTED" ? "bad" : "warn"}>{row.status === "CONFIRMED" ? "Confirmed" : row.status === "REJECTED" ? "Rejected" : "Waiting"}</Badge></li>)}</ul></Panel>}
      {dialog === "parts" && <PartsDialog invoice={invoice} currency={currency} onClose={close} />}
      {dialog === "credit" && <CreditDialog invoice={invoice} currency={currency} available={credit?.balance ?? "0"} onClose={close} />}
      {dialog === "claim" && <ClaimDialog invoice={invoice} currency={currency} onClose={close} />}
    </div>
  );
}

const cents = (value: string): number => Math.round(Number(value) * 100);
const split = (total: string, count: number, today: string) => { const each = Math.floor(cents(total) / count); return Array.from({ length: count }, (_, index) => ({ key: crypto.randomUUID(), dueOn: addDays(today, index * 30), amount: ((index === count - 1 ? cents(total) - each * (count - 1) : each) / 100).toFixed(2) })); };

function PartsDialog({ invoice, currency, onClose }: DialogProps) {
  const { say } = useText();
  const { timezone } = useActiveLocation();
  const today = localDay(new Date(), timezone);
  const schema = Yup.object({ parts: Yup.array().of(Yup.object({ dueOn: chosen("Date"), amount: positiveMoney("Amount") })).min(2) });
  return (
    <FormDialog title="Plan installments" initialValues={{ parts: split(invoice.total, 3, today) }} schema={schema} save={(values) => service.saveInstallments({ id: invoice.id, parts: values.parts.map(({ dueOn, amount }) => ({ dueOn, amount })) })} refresh={REFRESH} success="Installments saved" submitLabel="Save installments" onClose={onClose}>
      {(form) => {
        const difference = cents(invoice.total) - form.values.parts.reduce((sum, part) => sum + (cents(part.amount) || 0), 0);
        return (
          <FieldArray name="parts">
            {(list) => (
              <>
                {form.values.parts.map((part, index) => <div key={part.key} className="grid grid-cols-[1fr_1fr_auto] items-start gap-3"><TextField name={`parts.${index}.dueOn`} label={`${say("Date")} ${index + 1}`} type="date" required /><TextField name={`parts.${index}.amount`} label={`${say("Amount")} ${index + 1}`} inputMode="decimal" required /><Button variant="quiet" size="icon" className="mt-6.5" disabled={form.values.parts.length <= 2} aria-label={`Remove installment ${index + 1}`} onClick={() => list.remove(index)}><X className="size-4" aria-hidden /></Button></div>)}
                <div className="flex items-center justify-between"><Button size="sm" variant="secondary" onClick={() => list.push({ key: crypto.randomUUID(), dueOn: "", amount: difference > 0 ? (difference / 100).toFixed(2) : "" })}>Add installment</Button><p className={difference ? "text-bad" : "text-good"}>{difference ? `${say("Difference")}: ${formatMoney(difference / 100, currency)}` : say("Adds up to the total")}</p></div>
              </>
            )}
          </FieldArray>
        );
      }}
    </FormDialog>
  );
}

function CreditDialog({ invoice, currency, available, onClose }: DialogProps & { available: string }) {
  const { say } = useText();
  // One key per opened dialog, so retrying never records the money twice.
  const [requestKey] = useState(() => crypto.randomUUID());
  const limit = Math.min(Number(available), Number(invoice.balance));
  const schema = Yup.object({ amount: positiveMoney("Amount").test("limit", `Enter an amount up to ${formatMoney(limit, currency)}`, (value) => Number(value) <= limit) });
  return <FormDialog title="Use advance payment" width="sm" initialValues={{ amount: limit.toFixed(2) }} schema={schema} save={({ amount }) => service.payFromCredit({ id: invoice.id, amount, requestKey })} refresh={REFRESH} success="Advance used" submitLabel="Pay from advance" onClose={onClose}>{() => <TextField name="amount" label={`${say("Amount")} (${currency})`} inputMode="decimal" required />}</FormDialog>;
}

function ClaimDialog({ invoice, currency, onClose }: DialogProps) {
  const { say } = useText();
  const { data: policies = [] } = useQuery({ queryKey: [KEYS.policies, invoice.patient.id], queryFn: () => service.fetchPolicies(invoice.patient.id) });
  return (
    <FormDialog title="New insurance claim" width="sm" initialValues={{ policyId: "", amount: "" }} schema={Yup.object({ policyId: chosen("Policy"), amount: positiveMoney("Amount") })} save={(values) => service.createClaim({ invoiceId: invoice.id, ...values })} refresh={REFRESH} success="Claim created" submitLabel="Create claim" onClose={onClose}>
      {(form) => (
        <>
          <SelectField name="policyId" label="Policy" required placeholder="Choose" options={policies.map((item) => ({ value: item.id, label: `${item.insurer.name}, ${Number(item.coveragePercent)}%` }))} hint={policies.length ? undefined : "Add the insurance on the patient's billing tab first"} onPick={(id) => { const policy = policies.find((item) => item.id === id); if (policy) void form.setFieldValue("amount", Math.min(Number(invoice.balance), (Number(invoice.total) * Number(policy.coveragePercent)) / 100).toFixed(2)); }} />
          <TextField name="amount" label={`${say("Amount")} (${currency})`} inputMode="decimal" required />
        </>
      )}
    </FormDialog>
  );
}
