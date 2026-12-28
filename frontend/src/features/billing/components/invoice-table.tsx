"use client";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { DataTable, type Column } from "@/components/ui/data-table";
import { useCurrentUser } from "@/features/auth/hooks";
import { formatDay, formatMoney, fullName } from "@/utils/format";
import { INVOICE_LABELS, INVOICE_TONES, type InvoiceRow } from "../types";

export function InvoiceTable({ rows, showPatient = true }: { rows: InvoiceRow[]; showPatient?: boolean }) {
  const { currency } = useCurrentUser().organization;
  const columns: Column<InvoiceRow>[] = [
    { label: "Invoice", hideLabelOnMobile: true, render: (row) => <Link href={`/billing/${row.id}`} className="font-semibold text-brand hover:underline">{row.invoiceNumber}</Link> },
    ...(showPatient ? [{ label: "Patient", render: (row: InvoiceRow) => fullName(row.patient) }] : []),
    { label: "Date", render: (row) => formatDay(row.createdAt) }, { label: "Location", render: (row) => row.location.name }, { label: "Total", align: "right", render: (row) => formatMoney(row.total, currency) }, { label: "Balance", align: "right", render: (row) => formatMoney(row.balance, currency) },
    { label: "Status", render: (row) => <Badge tone={INVOICE_TONES[row.status]}>{INVOICE_LABELS[row.status]}</Badge> },
  ];
  return <DataTable caption="Invoices" rows={rows} columns={columns} rowKey={(row) => row.id} />;
}
