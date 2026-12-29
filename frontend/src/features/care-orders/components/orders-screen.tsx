"use client";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Pagination } from "@/components/ui/pagination";
import { PageHeader, Panel } from "@/components/ui/panel";
import { Select } from "@/components/ui/select";
import { EmptyState, QueryView } from "@/components/ui/states";
import { toOptions } from "@/constants/labels";
import { KEYS } from "@/constants/query-keys";
import { useActiveLocation, usePermissions } from "@/features/auth/hooks";
import { useText } from "@/i18n/use-text";
import { formatDay, fullName } from "@/utils/format";
import { fetchOrders, ORDER_KINDS, ORDER_LABELS, ORDER_TONES, type CareOrder } from "../service";
import { NewOrderDialog, OrderDialog } from "./order-dialogs";

const isLate = (order: CareOrder): boolean => Boolean(order.dueOn && order.dueOn.slice(0, 10) < new Date().toISOString().slice(0, 10) && (order.status === "ORDERED" || order.status === "SENT"));

export function OrdersScreen() {
  const { locationId } = useActiveLocation();
  return <><PageHeader title="Orders and referrals" description="Every test and referral until its result is reviewed." /><OrderList filter={{ locationId }} /></>;
}

type OrderListProps = { filter: { locationId?: string | null; patientId?: string; encounterId?: string }; adding?: { patientId: string; encounterId?: string; locationId?: string } };

// Orders of the clinic, of one patient or of one visit.
export function OrderList({ filter, adding }: OrderListProps) {
  const { say } = useText();
  const { can } = usePermissions();
  const [status, setStatus] = useState(adding ? "ALL" : "");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<CareOrder | "new" | null>(null);
  const params = { ...filter, page, openOnly: status === "", status: status === "ALL" ? "" : status };
  const query = useQuery({ queryKey: [KEYS.careOrders, params], queryFn: ({ signal }) => fetchOrders(params, signal) });
  const columns: Column<CareOrder>[] = [
    { label: "Order", hideLabelOnMobile: true, render: (row) => <button type="button" onClick={() => setOpen(row)} className="rounded text-start font-semibold text-brand hover:underline">{row.title}</button> }, ...(adding ? [] : [{ label: "Patient", render: (row: CareOrder) => fullName(row.patient) }, { label: "Type", render: (row: CareOrder) => ORDER_KINDS[row.kind] }, { label: "Sent to", render: (row: CareOrder) => row.sentTo ?? "" }]),
    { label: "Expected by", render: (row) => (row.dueOn ? <span className={isLate(row) ? "font-semibold text-bad" : ""}>{isLate(row) && `${say("Late")}, `}{formatDay(row.dueOn)}</span> : "") }, { label: "Status", render: (row) => <Badge tone={ORDER_TONES[row.status]}>{ORDER_LABELS[row.status]}</Badge> },
  ];
  return (
    <Panel title="Orders and referrals" flush actions={adding ? can("encounters.update") && <Button size="sm" variant="secondary" onClick={() => setOpen("new")}>New order</Button> : <Select aria-label="Status" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }} options={[{ value: "", label: "Open orders" }, ...toOptions(ORDER_LABELS), { value: "ALL", label: "All orders" }]} className="w-44" />}>
      <QueryView query={query} isEmpty={(data) => !data.items.length} empty={adding ? <p className="p-4 text-ink-soft sm:p-5">{say("No orders yet.")}</p> : <EmptyState title="No orders here">Doctors add orders and referrals from a visit or a patient record.</EmptyState>}>{(data) => <><DataTable caption="Orders and referrals" rows={data.items} columns={columns} rowKey={(row) => row.id} />{data.total > data.pageSize && <Pagination data={data} onPage={setPage} />}</>}</QueryView>
      {open === "new" && adding && <NewOrderDialog {...adding} onClose={() => setOpen(null)} />}
      {open && open !== "new" && <OrderDialog order={open} onClose={() => setOpen(null)} />}
    </Panel>
  );
}
