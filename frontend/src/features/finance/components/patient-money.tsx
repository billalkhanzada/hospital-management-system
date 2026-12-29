"use client";
import { useQuery } from "@tanstack/react-query";
import { FieldArray } from "formik";
import { Plus, X } from "@/components/ui/icons";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import * as Yup from "yup";
import { SelectField, TextField } from "@/components/forms/fields";
import { FormDialog } from "@/components/forms/form-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { QueryView } from "@/components/ui/states";
import { toOptions } from "@/constants/labels";
import { KEYS } from "@/constants/query-keys";
import { useActiveLocation, useCurrentUser, usePermissions } from "@/features/auth/hooks";
import { fetchServices } from "@/features/billing/service";
import { useActiveItems } from "@/features/catalogs/hooks";
import { useSave } from "@/hooks/use-save";
import { useText } from "@/i18n/use-text";
import { formatDay, formatMoney } from "@/utils/format";
import { chosen, numberIn, optional, positiveMoney, required } from "@/utils/validation";
import * as service from "../service";

type PartProps = { patientId: string; canChange: boolean };

// Packages, estimates, advance payments and insurance of one patient.
export function PatientMoney({ patientId, isArchived }: { patientId: string; isArchived: boolean }) {
  const { can } = usePermissions();
  const canCreate = can("billing.create") && !isArchived;
  const canUpdate = can("billing.update") && !isArchived;
  return (
    <div className="mb-5 grid grid-cols-1 items-start gap-5 xl:grid-cols-2">
      <PlansPanel patientId={patientId} canChange={canCreate} canUse={canUpdate} /><CreditPanel patientId={patientId} canChange={canUpdate} />
      <EstimatesPanel patientId={patientId} canChange={canCreate} /><PoliciesPanel patientId={patientId} canChange={canUpdate} />
    </div>
  );
}

const useLocationOptions = () => { const { locationId, locations } = useActiveLocation(); return { first: locationId ?? (locations.length === 1 ? (locations[0]?.id ?? "") : ""), options: locations.map((item) => ({ value: item.id, label: item.name })) }; };
const Nothing = ({ children }: { children: string }) => { const { say } = useText(); return <p className="text-ink-soft">{say(children)}</p>; };

function PlansPanel({ patientId, canChange, canUse }: PartProps & { canUse: boolean }) {
  const { say } = useText();
  const { currency } = useCurrentUser().organization;
  const places = useLocationOptions();
  const [isSelling, setIsSelling] = useState(false);
  const plans = useActiveItems("care-plans");
  const query = useQuery({ queryKey: [KEYS.patientPlans, patientId], queryFn: () => service.fetchPlansOf(patientId) });
  const take = useSave({ save: service.takePlanSession, refresh: [KEYS.patientPlans], success: "Session recorded" });
  return (
    <Panel title="Packages and memberships" actions={canChange && <Button size="sm" variant="secondary" onClick={() => setIsSelling(true)}>Sell a plan</Button>}>
      <QueryView query={query} isEmpty={(rows) => !rows.length} empty={<Nothing>No packages yet.</Nothing>}>
        {(rows) => (
          <ul className="space-y-4">
            {rows.map((row) => {
              const left = row.sessionsTotal === null ? null : row.sessionsTotal - row.sessionsUsed;
              return (
                <li key={row.id} className="flex flex-wrap items-center justify-between gap-3">
                  <span><span className="font-semibold">{row.plan.name}</span><span className="block text-sm text-ink-soft">{left !== null && `${left} ${say("of")} ${row.sessionsTotal} ${say("sessions left")}, `}{Number(row.plan.discountPercent) > 0 && `${Number(row.plan.discountPercent)}% ${say("discount")}, `}{say("until")} {formatDay(row.expiresOn)}, <Link href={`/billing/${row.invoice.id}`} className="font-semibold text-brand hover:underline">{row.invoice.invoiceNumber}</Link></span></span>
                  {canUse && left !== null && left > 0 && <Button size="sm" variant="secondary" disabled={take.isPending} aria-label={`Use a session of ${row.plan.name}`} onClick={() => take.mutate(row.id)}>Use a session</Button>}
                </li>
              );
            })}
          </ul>
        )}
      </QueryView>
      {isSelling && (
        <FormDialog title="Sell a plan" width="sm" initialValues={{ planId: "", locationId: places.first }} schema={Yup.object({ planId: chosen("Plan"), locationId: chosen("Location") })} save={(values) => service.sellPlan({ patientId, ...values })} refresh={[KEYS.patientPlans, KEYS.invoices, KEYS.dashboard]} success="Plan sold and invoiced" submitLabel="Create invoice" onClose={() => setIsSelling(false)}>
          {() => <><SelectField name="planId" label="Plan" required placeholder="Choose" options={plans.map((plan) => ({ value: plan.id, label: `${plan.name}, ${formatMoney(plan.price, currency)}` }))} /><SelectField name="locationId" label="Location" required placeholder="Choose a location" options={places.options} /></>}
        </FormDialog>
      )}
    </Panel>
  );
}

function CreditPanel({ patientId, canChange }: PartProps) {
  const { say } = useText();
  const { currency } = useCurrentUser().organization;
  const places = useLocationOptions();
  const [kind, setKind] = useState<"DEPOSIT" | "RETURN" | null>(null);
  const query = useQuery({ queryKey: [KEYS.credit, patientId], queryFn: () => service.fetchCredit(patientId) });
  const isDeposit = kind === "DEPOSIT";
  return (
    <Panel title="Advance payments" actions={canChange && <span className="flex gap-2">{Number(query.data?.balance) > 0 && <Button size="sm" variant="quiet" onClick={() => setKind("RETURN")}>Return money</Button>}<Button size="sm" variant="secondary" onClick={() => setKind("DEPOSIT")}>Take advance</Button></span>}>
      <QueryView query={query}>
        {(credit) => (
          <>
            <p className="font-bold">{say("Available")}: <span data-testid="credit-balance">{formatMoney(credit.balance, currency)}</span></p>
            <ul className="mt-3 space-y-2 text-sm">{credit.entries.slice(0, 8).map((entry) => <li key={entry.id} className="flex justify-between gap-4"><span>{say(entry.invoiceId ? "Used for an invoice" : Number(entry.amount) < 0 ? "Returned" : "Advance")} <span className="text-ink-soft">{formatDay(entry.createdAt)}{entry.note && `, ${entry.note}`}</span></span><span className="tabular-nums">{formatMoney(entry.amount, currency)}</span></li>)}</ul>
          </>
        )}
      </QueryView>
      {kind && <CreditDialog kind={kind} patientId={patientId} title={isDeposit ? "Take an advance payment" : "Return advance money"} currency={currency} places={places} onClose={() => setKind(null)} />}
    </Panel>
  );
}

type CreditDialogProps = { kind: "DEPOSIT" | "RETURN"; patientId: string; title: string; currency: string; places: ReturnType<typeof useLocationOptions>; onClose: () => void };

function CreditDialog({ kind, patientId, title, currency, places, onClose }: CreditDialogProps) {
  const { say } = useText();
  // One key per opened dialog, so retrying never records the money twice.
  const [requestKey] = useState(() => crypto.randomUUID());
  return (
    <FormDialog title={title} width="sm" initialValues={{ amount: "", method: "CASH", locationId: places.first, note: "" }} schema={Yup.object({ amount: positiveMoney("Amount"), method: chosen("Method"), locationId: chosen("Location"), note: optional("Note", 255) })} save={(values) => service.recordCredit({ patientId, kind, requestKey, ...values })} refresh={[KEYS.credit, KEYS.reports]} success="Recorded" submitLabel="Record" onClose={onClose}>
      {() => <><TextField name="amount" label={`${say("Amount")} (${currency})`} inputMode="decimal" required /><SelectField name="method" label="Method" required options={toOptions(service.DEPOSIT_METHODS)} /><SelectField name="locationId" label="Location" required placeholder="Choose a location" options={places.options} /><TextField name="note" label="Note" /></>}
    </FormDialog>
  );
}

const estimateSchema = Yup.object({ title: required("Title", 150), locationId: chosen("Location"), items: Yup.array().of(Yup.object({ serviceId: chosen("Service"), quantity: numberIn("Quantity", 1, 999).required("Quantity is required"), note: optional("Note", 80) })) });
const emptyLine = () => ({ key: crypto.randomUUID(), serviceId: "", quantity: "1", note: "" });

function EstimatesPanel({ patientId, canChange }: PartProps) {
  const { say } = useText();
  const router = useRouter();
  const { currency } = useCurrentUser().organization;
  const places = useLocationOptions();
  const [isAdding, setIsAdding] = useState(false);
  const { data: services = [] } = useQuery({ queryKey: [KEYS.services], queryFn: fetchServices });
  const query = useQuery({ queryKey: [KEYS.estimates, patientId], queryFn: () => service.fetchEstimates(patientId) });
  const answer = useSave({ save: service.setEstimate, refresh: [KEYS.estimates], success: "Estimate updated" });
  const bill = useSave({ save: service.invoiceEstimate, refresh: [KEYS.estimates, KEYS.invoices, KEYS.dashboard], success: "Invoice created" });
  const isBusy = answer.isPending || bill.isPending;
  return (
    <Panel title="Treatment estimates" actions={canChange && <Button size="sm" variant="secondary" onClick={() => setIsAdding(true)}>New estimate</Button>}>
      <QueryView query={query} isEmpty={(rows) => !rows.length} empty={<Nothing>No estimates yet.</Nothing>}>
        {(rows) => (
          <ul className="space-y-5">
            {rows.map((row) => (
              <li key={row.id}>
                <p className="flex flex-wrap items-center gap-2"><span className="font-semibold">{row.title}</span><Badge tone={service.ESTIMATE_TONES[row.status]}>{service.ESTIMATE_LABELS[row.status]}</Badge><strong className="ms-auto">{formatMoney(row.total, currency)}</strong></p>
                <p className="text-sm text-ink-soft">{row.estimateNumber}, {formatDay(row.createdAt)}{row.validUntil && `, ${say("valid until")} ${formatDay(row.validUntil)}`}</p>
                <ul className="mt-1 text-sm">{row.items.map((item, index) => <li key={index}>{item.quantity} × {item.description}{item.note && `, ${item.note}`} <span className="text-ink-soft">{formatMoney(item.total, currency)}</span></li>)}</ul>
                <div className="mt-2 flex flex-wrap gap-2">
                  {canChange && row.status === "DRAFT" && <><Button size="sm" variant="secondary" disabled={isBusy} aria-label={`Patient accepts ${row.estimateNumber}`} onClick={() => answer.mutate({ id: row.id, status: "ACCEPTED" })}>Patient accepts</Button><Button size="sm" variant="quiet" disabled={isBusy} aria-label={`Patient declines ${row.estimateNumber}`} onClick={() => answer.mutate({ id: row.id, status: "DECLINED" })}>Patient declines</Button></>}
                  {canChange && row.status === "ACCEPTED" && <Button size="sm" isLoading={bill.isPending} aria-label={`Create invoice from ${row.estimateNumber}`} onClick={() => bill.mutate(row.id, { onSuccess: ({ invoiceId }) => router.push(`/billing/${invoiceId}`) })}>Create invoice</Button>}
                  {row.invoiceId && <Link href={`/billing/${row.invoiceId}`} className="text-sm font-semibold text-brand hover:underline">{say("Open invoice")}</Link>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </QueryView>
      {isAdding && (
        <FormDialog title="New estimate" width="lg" initialValues={{ title: "", locationId: places.first, validUntil: "", items: [emptyLine()] }} schema={estimateSchema} save={(values) => service.createEstimate({ patientId, ...values })} refresh={[KEYS.estimates]} success="Estimate saved" submitLabel="Save estimate" onClose={() => setIsAdding(false)}>
          {(form) => (
            <>
              <div className="grid gap-4 sm:grid-cols-3"><TextField name="title" label="Title" required placeholder="Crown on 36" /><SelectField name="locationId" label="Location" required placeholder="Choose a location" options={places.options} /><TextField name="validUntil" label="Valid until" type="date" /></div>
              <FieldArray name="items">
                {(list) => (
                  <>
                    {form.values.items.map((item, index) => (
                      <div key={item.key} className="grid items-start gap-3 border-t border-line pt-4 sm:grid-cols-[2fr_5rem_1fr_auto]">
                        <SelectField name={`items.${index}.serviceId`} label={`${say("Service")} ${index + 1}`} required placeholder="Choose" options={services.filter((row) => row.isActive).map((row) => ({ value: row.id, label: `${row.name}, ${formatMoney(row.price, currency)}` }))} /><TextField name={`items.${index}.quantity`} label="Quantity" inputMode="numeric" required /><TextField name={`items.${index}.note`} label="Tooth or note" />
                        {form.values.items.length > 1 && <Button variant="quiet" size="icon" className="sm:mt-6.5" aria-label={`Remove service ${index + 1}`} onClick={() => list.remove(index)}><X className="size-4" aria-hidden /></Button>}
                      </div>
                    ))}
                    <Button variant="secondary" size="sm" onClick={() => list.push(emptyLine())}><Plus className="size-4" aria-hidden /> Add another service</Button>
                  </>
                )}
              </FieldArray>
            </>
          )}
        </FormDialog>
      )}
    </Panel>
  );
}

const policySchema = Yup.object({ insurerId: chosen("Insurance company"), policyNumber: required("Policy number", 60), coveragePercent: numberIn("Coverage", 0, 100, false).required("Coverage is required") });

function PoliciesPanel({ patientId, canChange }: PartProps) {
  const { say } = useText();
  const [isAdding, setIsAdding] = useState(false);
  const insurers = useActiveItems("insurers");
  const query = useQuery({ queryKey: [KEYS.policies, patientId], queryFn: () => service.fetchPolicies(patientId) });
  return (
    <Panel title="Insurance" actions={canChange && <Button size="sm" variant="secondary" onClick={() => setIsAdding(true)}>Add or change policy</Button>}>
      <QueryView query={query} isEmpty={(rows) => !rows.length} empty={<Nothing>No insurance recorded.</Nothing>}>{(rows) => <ul className="space-y-3">{rows.map((row) => <li key={row.id}><p className="font-semibold">{row.insurer.name}</p><p className="text-sm text-ink-soft">{row.policyNumber}, {Number(row.coveragePercent)}% {say("covered")}{row.expiresOn && `, ${say("until")} ${formatDay(row.expiresOn)}`}</p></li>)}</ul>}</QueryView>
      {isAdding && (
        <FormDialog title="Insurance policy" width="sm" initialValues={{ insurerId: "", policyNumber: "", coveragePercent: "", expiresOn: "" }} schema={policySchema} save={(values) => service.savePolicy({ patientId, ...values })} refresh={[KEYS.policies]} success="Insurance saved" submitLabel="Save policy" onClose={() => setIsAdding(false)}>
          {() => <><SelectField name="insurerId" label="Insurance company" required placeholder="Choose" options={insurers.map((item) => ({ value: item.id, label: item.name }))} hint="One policy per company. Saving again replaces it." /><TextField name="policyNumber" label="Policy number" required /><TextField name="coveragePercent" label="Covered percent" inputMode="decimal" required /><TextField name="expiresOn" label="Valid until" type="date" /></>}
        </FormDialog>
      )}
    </Panel>
  );
}
