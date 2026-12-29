"use client";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import * as Yup from "yup";
import { AppForm } from "@/components/forms/app-form";
import { FormActions, TextField } from "@/components/forms/fields";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Panel } from "@/components/ui/panel";
import { EmptyState, QueryView } from "@/components/ui/states";
import { KEYS } from "@/constants/query-keys";
import { INVOICE_LABELS, INVOICE_TONES } from "@/features/billing/types";
import { useSave } from "@/hooks/use-save";
import { useText } from "@/i18n/use-text";
import { formatDay, formatMoney } from "@/utils/format";
import { positiveMoney, required } from "@/utils/validation";
import { fetchPortalInvoices, reportTransfer } from "../service";
import type { PortalHome, PortalInvoice } from "../types";

const CLAIM_LABELS = { PENDING: "being checked", CONFIRMED: "confirmed", REJECTED: "not found" } as const;

export function PortalBills({ home, patientId }: { home: PortalHome; patientId: string }) {
  const { say } = useText();
  const [paying, setPaying] = useState<PortalInvoice | null>(null);
  const { currency, transferDetails } = home.clinic;
  const query = useQuery({ queryKey: [KEYS.portal, "invoices"], queryFn: fetchPortalInvoices });
  return (
    <>
      <Panel title="Bills" flush>
        <QueryView query={query} isEmpty={(rows) => !rows.some((row) => row.patientId === patientId)} empty={<EmptyState title="No bills yet" />}>
          {(rows) => (
            <ul className="divide-y divide-line">
              {rows.filter((row) => row.patientId === patientId).map((row) => {
                const isOpen = Number(row.balance) > 0;
                return (
                  <li key={row.id} className="grid gap-3 px-4 py-4 sm:grid-cols-[1fr_auto] sm:px-5">
                    <div>
                      <p className="flex flex-wrap items-center gap-2 font-semibold">{row.invoiceNumber} <Badge tone={INVOICE_TONES[row.status]}>{INVOICE_LABELS[row.status]}</Badge></p>
                      <p className="text-sm text-ink-soft">{formatDay(row.createdAt)}, {row.items.map((item) => item.description).join(", ")}</p>
                      {row.installments.length > 0 && <p className="mt-1 text-sm">{say("Installments")}: {row.installments.map((part) => `${formatDay(part.dueOn)} ${formatMoney(part.amount, currency)}`).join(", ")}</p>}
                      {row.transferClaims.map((claim) => <p key={claim.id} className="mt-1 text-sm text-ink-soft">{say("Transfer")} {claim.reference}, {formatMoney(claim.amount, currency)}: {say(CLAIM_LABELS[claim.status])}</p>)}
                    </div>
                    <div className="sm:text-end"><p className="font-bold">{formatMoney(row.total, currency)}</p>{isOpen && <p className="text-sm text-ink-soft">{say("To pay")} {formatMoney(row.balance, currency)}</p>}</div>
                    {isOpen && transferDetails && (
                      <div className="flex flex-wrap gap-2 sm:col-span-2">
                        <Button size="sm" variant="secondary" onClick={() => setPaying(row)}>I paid by transfer</Button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </QueryView>
      </Panel>
      {paying && <TransferDialog invoice={paying} currency={currency} details={transferDetails ?? ""} onClose={() => setPaying(null)} />}
    </>
  );
}

// JazzCash, Easypaisa and bank transfers count after the clinic has seen the money.
function TransferDialog({ invoice, currency, details, onClose }: { invoice: PortalInvoice; currency: string; details: string; onClose: () => void }) {
  const { say } = useText();
  const send = useSave({ save: reportTransfer, refresh: [KEYS.portal], success: "Sent. The clinic will check it.", showError: false });
  const schema = Yup.object({ amount: positiveMoney("Amount"), reference: required("Transaction number", 100) });
  return (
    <Modal title="Pay by mobile wallet or bank" onClose={onClose} width="sm">
      <p className="mb-1 font-semibold">{say("1. Send the money to")}</p><p className="mb-4 rounded-control bg-canvas px-4 py-3 whitespace-pre-line" dir="auto">{details}</p>
      <p className="mb-2 font-semibold">{say("2. Tell us about it")}</p>
      <AppForm initialValues={{ amount: Number(invoice.balance).toFixed(2), reference: "" }} schema={schema} onSubmit={async (values) => { await send.mutateAsync({ id: invoice.id, ...values }); onClose(); }}>
        {(form) => <><TextField name="amount" label={`${say("Amount")} (${currency})`} inputMode="decimal" required /><TextField name="reference" label="Transaction number" required hint="It is in the message you got after paying" /><FormActions><Button variant="secondary" onClick={onClose}>Go back</Button><Button type="submit" isLoading={form.isSubmitting}>Send to the clinic</Button></FormActions></>}
      </AppForm>
    </Modal>
  );
}
