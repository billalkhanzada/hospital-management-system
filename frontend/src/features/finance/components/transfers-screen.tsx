"use client";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DataTable, type Column } from "@/components/ui/data-table";
import { PageHeader, Panel } from "@/components/ui/panel";
import { EmptyState, QueryView } from "@/components/ui/states";
import { KEYS } from "@/constants/query-keys";
import { useCurrentUser, usePermissions } from "@/features/auth/hooks";
import { useSave } from "@/hooks/use-save";
import { formatDateTime, formatMoney, fullName } from "@/utils/format";
import { answerTransfer, fetchTransfers, type Transfer } from "../service";

// JazzCash, Easypaisa and bank transfers that patients reported. A person checks the account first.
export function TransfersScreen() {
  const { can } = usePermissions();
  const { currency, timezone } = useCurrentUser().organization;
  const [deciding, setDeciding] = useState<{ transfer: Transfer; answer: "confirm" | "reject" } | null>(null);
  const query = useQuery({ queryKey: [KEYS.transfers], queryFn: fetchTransfers });
  const decide = useSave({ save: answerTransfer, refresh: [KEYS.transfers, KEYS.invoices, KEYS.dashboard, KEYS.reports], success: "Transfer updated" });
  const columns: Column<Transfer>[] = [
    { label: "Invoice", hideLabelOnMobile: true, render: (row) => row.invoice && <Link href={`/billing/${row.invoice.id}`} className="font-semibold text-brand hover:underline">{row.invoice.invoiceNumber}</Link> }, { label: "Patient", render: (row) => row.invoice && fullName(row.invoice.patient) },
    { label: "Transaction number", render: (row) => <span className="font-semibold">{row.reference}</span> }, { label: "Reported", render: (row) => formatDateTime(row.createdAt, timezone) }, { label: "Amount", align: "right", render: (row) => formatMoney(row.amount, currency) },
    ...(can("billing.update") ? [{ label: "Change", align: "right" as const, render: (row: Transfer) => <span className="inline-flex gap-1"><Button size="sm" aria-label={`Confirm transfer ${row.reference}`} onClick={() => setDeciding({ transfer: row, answer: "confirm" })}>Confirm</Button><Button size="sm" variant="quiet" aria-label={`Reject transfer ${row.reference}`} onClick={() => setDeciding({ transfer: row, answer: "reject" })}>Not found</Button></span> }] : []),
  ];
  const isConfirm = deciding?.answer === "confirm";
  return (
    <>
      <PageHeader title="Reported transfers" description="Patients say they paid by mobile wallet or bank. Look in your account before you confirm." />
      <Panel flush><QueryView query={query} isEmpty={(rows) => !rows.length} empty={<EmptyState title="No transfers to check" />}>{(rows) => <DataTable caption="Reported transfers" rows={rows} columns={columns} rowKey={(row) => row.id} />}</QueryView></Panel>
      {deciding && (
        <ConfirmDialog title={isConfirm ? `Did ${formatMoney(deciding.transfer.amount, currency)} arrive?` : "Mark as not found?"} confirmLabel={isConfirm ? "Yes, record payment" : "Mark as not found"} isDanger={!isConfirm} isLoading={decide.isPending} onClose={() => setDeciding(null)} onConfirm={() => decide.mutate({ id: deciding.transfer.id, answer: deciding.answer }, { onSettled: () => setDeciding(null) })}>
          {isConfirm ? "This records a payment on the invoice." : "The invoice stays unpaid and the patient sees that the transfer was not found."}
        </ConfirmDialog>
      )}
    </>
  );
}
