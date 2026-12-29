"use client";
import { useQuery } from "@tanstack/react-query";
import { Printer } from "@/components/ui/icons";
import Link from "next/link";
import { useState } from "react";
import { Letterhead } from "@/components/print/letterhead";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { PageHeader, Panel } from "@/components/ui/panel";
import { QueryView } from "@/components/ui/states";
import { KEYS } from "@/constants/query-keys";
import { useCurrentUser, usePermissions } from "@/features/auth/hooks";
import { InvoiceExtras } from "@/features/finance/components/invoice-extras";
import { WhatsappDialog } from "@/features/follow-ups/components/whatsapp";
import { MovementDialog } from "@/features/payments/components/movement-dialog";
import { useSave } from "@/hooks/use-save";
import { useText } from "@/i18n/use-text";
import { cn } from "@/utils/cn";
import { formatDateTime, formatDay, formatMoney, fullName } from "@/utils/format";
import { fetchInvoice, voidInvoice } from "../service";
import { INVOICE_LABELS, INVOICE_TONES, METHOD_LABELS, type Invoice } from "../types";

export function InvoiceDetail({ id }: { id: string }) {
  const query = useQuery({ queryKey: [KEYS.invoices, id], queryFn: () => fetchInvoice(id), placeholderData: undefined });
  return <QueryView query={query}>{(invoice) => <Detail invoice={invoice} />}</QueryView>;
}

function Detail({ invoice }: { invoice: Invoice }) {
  const { can } = usePermissions();
  const { organization } = useCurrentUser();
  const { say } = useText();
  const [dialog, setDialog] = useState<"PAYMENT" | "REFUND" | "VOID" | "WHATSAPP" | null>(null);
  const voiding = useSave({ save: voidInvoice, refresh: [KEYS.invoices, KEYS.dashboard, KEYS.reports], success: "Invoice voided" });
  const show = (value: string): string => formatMoney(value, organization.currency);
  const [isVoid, hasPaid, hasBalance] = [invoice.status === "VOID", Number(invoice.paid) > 0, Number(invoice.balance) > 0];
  const close = (): void => setDialog(null);
  const totals: [string, string][] = [["Subtotal", show(invoice.subtotal)], ...(Number(invoice.discount) ? [["Discount", `- ${show(invoice.discount)}`] as [string, string]] : []), [`Tax (${Number(invoice.taxRate)}%)`, show(invoice.tax)]];
  return (
    <>
      <PageHeader
        title={invoice.invoiceNumber} description={<span className="flex items-center gap-3">{formatDay(invoice.createdAt)} <Badge tone={INVOICE_TONES[invoice.status]}>{INVOICE_LABELS[invoice.status]}</Badge></span>}
        actions={
          <>
            <Button variant="quiet" onClick={() => window.print()}><Printer className="size-4" aria-hidden /> Print</Button>
            {!isVoid && <Button variant="secondary" onClick={() => setDialog("WHATSAPP")}>Send on WhatsApp</Button>}
            {can("billing.update") && !isVoid && !hasPaid && <Button variant="secondary" onClick={() => setDialog("VOID")}>Void</Button>}
            {can("billing.refund") && !isVoid && hasPaid && <Button variant="secondary" onClick={() => setDialog("REFUND")}>Refund</Button>}
            {can("billing.update") && !isVoid && hasBalance && <Button onClick={() => setDialog("PAYMENT")}>Record payment</Button>}
          </>
        }
      />
      {isVoid && <p className="mb-5 rounded-control bg-warn-tint px-4 py-2.5 text-warn">{say("Voided:")}{" "}{invoice.voidReason}</p>}
      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Panel className="print-sheet">
          <Letterhead showTax />
          <h2 className="mb-4 text-lg font-bold">{say(organization.salesTaxNumber ? "Tax invoice" : "Invoice")} <span className="font-normal text-ink-soft">{invoice.invoiceNumber}, {formatDay(invoice.createdAt)}</span></h2>
          <div className="mb-6 grid gap-5 sm:grid-cols-2">
            <div><p className="text-sm text-ink-faint">{say("From")}</p><p className="font-bold">{organization.name}</p><p className="text-ink-soft">{[invoice.location.name, invoice.location.address, invoice.location.phone].filter(Boolean).join(", ")}</p></div>
            <div><p className="text-sm text-ink-faint">{say("Billed to")}</p><Link href={`/patients/${invoice.patient.id}`} className="font-bold hover:underline">{fullName(invoice.patient)}</Link><p className="text-ink-soft">{invoice.patient.patientNumber}, {invoice.patient.phone}</p>{invoice.dueOn && <p className="text-ink-soft">{say("Due")}{" "}{formatDay(invoice.dueOn)}</p>}</div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <caption className="sr-only">{say("Invoice items")}</caption>
              <thead className="border-b border-line text-start text-ink-soft"><tr><th scope="col" className="py-2 font-semibold">{say("Item")}</th><th scope="col" className="py-2 ps-3 text-end font-semibold">{say("Quantity")}</th><th scope="col" className="py-2 ps-3 text-end font-semibold">{say("Price")}</th><th scope="col" className="py-2 ps-3 text-end font-semibold">{say("Total")}</th></tr></thead>
              <tbody className="divide-y divide-line">{invoice.items.map((item) => <tr key={item.id}><td className="py-3">{item.description}</td><td className="py-3 ps-3 text-end">{item.quantity}</td><td className="py-3 ps-3 text-end whitespace-nowrap">{show(item.unitPrice)}</td><td className="py-3 ps-3 text-end whitespace-nowrap">{show(item.total)}</td></tr>)}</tbody>
            </table>
          </div>
          <dl className="mt-3 ms-auto max-w-xs space-y-1.5 border-t border-line pt-4 text-sm">
            {totals.map(([label, value]) => <div key={label} className="flex justify-between gap-4"><dt className="text-ink-soft">{label}</dt><dd>{value}</dd></div>)}
            <div className="flex justify-between gap-4 text-base font-bold"><dt>{say("Total")}</dt><dd>{show(invoice.total)}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-ink-soft">{say("Paid")}</dt><dd>{show(invoice.paid)}</dd></div>
            <div className="flex justify-between gap-4 border-t border-line pt-2 text-base font-bold"><dt>{say("Balance")}</dt><dd data-testid="invoice-balance">{show(invoice.balance)}</dd></div>
          </dl>
          {invoice.notes && <p className="mt-5 border-t border-line pt-4 whitespace-pre-line text-ink-soft">{invoice.notes}</p>}
        </Panel>
        <div className="space-y-5">
        <Panel title="Payments">
          {invoice.payments.length ? (
            <ul className="space-y-4">
              {invoice.payments.map((payment) => (
                <li key={payment.id} className="flex justify-between gap-4">
                  <div><p className="font-semibold">{payment.kind === "REFUND" ? "Refund" : "Payment"}, {METHOD_LABELS[payment.method as keyof typeof METHOD_LABELS].toLowerCase()}</p><p className="text-sm text-ink-soft">{formatDateTime(payment.createdAt, organization.timezone)}{payment.reference && `, ${payment.reference}`}</p>{payment.reason && <p className="text-sm text-ink-soft">{payment.reason}</p>}</div>
                  <p className={cn("font-semibold whitespace-nowrap", payment.kind === "REFUND" && "text-bad")}>{payment.kind === "REFUND" && "- "}{show(payment.amount)}</p>
                </li>
              ))}
            </ul>
          ) : <p className="text-ink-soft">{say("No payments yet.")}</p>}
        </Panel>
        <InvoiceExtras invoice={invoice} currency={organization.currency} />
        </div>
      </div>
      {(dialog === "PAYMENT" || dialog === "REFUND") && <MovementDialog invoice={invoice} kind={dialog} currency={organization.currency} onClose={close} />}
      {dialog === "WHATSAPP" && <WhatsappDialog patient={invoice.patient} text={`Hello ${invoice.patient.firstName},\nyour bill ${invoice.invoiceNumber} from ${organization.name} is ${show(invoice.total)}. Paid: ${show(invoice.paid)}. Left to pay: ${show(invoice.balance)}.`} onClose={close} />}
      {dialog === "VOID" && <ConfirmDialog title="Void this invoice?" confirmLabel="Void invoice" isDanger reasonLabel="Reason" isLoading={voiding.isPending} onClose={close} onConfirm={(reason) => voiding.mutate({ id: invoice.id, reason }, { onSuccess: close })}>The invoice keeps its number and stays on record, but nothing is owed. This cannot be undone.</ConfirmDialog>}
    </>
  );
}
