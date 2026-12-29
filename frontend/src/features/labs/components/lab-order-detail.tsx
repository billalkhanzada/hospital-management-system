"use client";
import { useQuery } from "@tanstack/react-query";
import { Printer } from "@/components/ui/icons";
import Link from "next/link";
import { useState } from "react";
import * as Yup from "yup";
import { TextField } from "@/components/forms/fields";
import { FormDialog } from "@/components/forms/form-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Facts, PageHeader, Panel } from "@/components/ui/panel";
import { QueryView } from "@/components/ui/states";
import { KEYS } from "@/constants/query-keys";
import { useCurrentUser, usePermissions } from "@/features/auth/hooks";
import { useSave } from "@/hooks/use-save";
import { formatDateTime, formatDay, fullName } from "@/utils/format";
import { fetchLabOrder, LAB_LABELS, LAB_TONES, reviewLabOrder, saveResults, setLabStatus, type LabOrder } from "../service";
import { ResultTable, showRange } from "./result-table";

export function LabOrderDetail({ id }: { id: string }) {
  const query = useQuery({ queryKey: [KEYS.labs, id], queryFn: () => fetchLabOrder(id), placeholderData: undefined });
  return <QueryView query={query}>{(order) => <Detail order={order} />}</QueryView>;
}

function Detail({ order }: { order: LabOrder }) {
  const { can } = usePermissions();
  const { doctorId } = useCurrentUser();
  const [dialog, setDialog] = useState<"results" | "cancel" | null>(null);
  const setStatus = useSave({ save: setLabStatus, refresh: [KEYS.labs], success: "Order updated" });
  const review = useSave({ save: reviewLabOrder, refresh: [KEYS.labs, KEYS.notifications], success: "Results reviewed" });
  const canManage = can("labs.manage");
  const isOpen = order.status === "ORDERED" || order.status === "COLLECTED";
  return (
    <>
      <PageHeader
        title={order.orderNumber} description={<span className="flex flex-wrap items-center gap-3">{formatDay(order.createdAt)} <Badge tone={LAB_TONES[order.status]}>{LAB_LABELS[order.status]}</Badge></span>}
        actions={
          <>
            <Button variant="quiet" onClick={() => window.print()}><Printer className="size-4" aria-hidden /> Print</Button>
            {canManage && isOpen && <Button variant="quiet" onClick={() => setDialog("cancel")}>Cancel order</Button>}
            {canManage && order.status === "ORDERED" && <Button variant="secondary" isLoading={setStatus.isPending} onClick={() => setStatus.mutate({ id: order.id, status: "COLLECTED" })}>Sample taken</Button>}
            {canManage && order.status !== "CANCELLED" && !order.reviewedAt && <Button variant={isOpen ? "primary" : "secondary"} onClick={() => setDialog("results")}>Enter results</Button>}
            {canManage && doctorId && order.status === "COMPLETED" && !order.reviewedAt && <Button isLoading={review.isPending} onClick={() => review.mutate(order.id)}>Mark reviewed</Button>}
          </>
        }
      />
      <div className="print-sheet space-y-5">
        <Panel title="Patient"><Facts items={[["Name", <Link key="patient" href={`/patients/${order.patient.id}`} className="font-semibold text-brand hover:underline">{fullName(order.patient)}</Link>], ["Number", order.patient.patientNumber], ["Date of birth", formatDay(order.patient.dateOfBirth)], ["Location", order.location.name], ["Notes for the lab", order.notes], ["Reviewed", order.reviewedAt && formatDateTime(order.reviewedAt, order.location.timezone)]]} /></Panel>
        <Panel title="Results" flush><ResultTable items={order.items} /></Panel>
      </div>
      {dialog === "results" && <ResultsDialog order={order} onClose={() => setDialog(null)} />}
      {dialog === "cancel" && <ConfirmDialog title="Cancel this order?" confirmLabel="Cancel order" isDanger isLoading={setStatus.isPending} onClose={() => setDialog(null)} onConfirm={() => setStatus.mutate({ id: order.id, status: "CANCELLED" }, { onSettled: () => setDialog(null) })}>The order stays on record. This cannot be undone.</ConfirmDialog>}
    </>
  );
}

function ResultsDialog({ order, onClose }: { order: LabOrder; onClose: () => void }) {
  const schema = Yup.object({ values: Yup.array().of(Yup.string().trim().max(60, "Use 60 characters or fewer")).test("any", "Enter at least one result", (values) => Boolean(values?.some(Boolean))) });
  const save = ({ values }: { values: string[] }) => saveResults({ id: order.id, results: order.items.flatMap((item, index) => (values[index]?.trim() ? [{ itemId: item.id, value: values[index].trim() }] : [])) });
  return (
    <FormDialog title="Enter results" width="sm" initialValues={{ values: order.items.map((item) => item.value ?? "") }} schema={schema} save={save} refresh={[KEYS.labs, KEYS.notifications]} success="Results saved" submitLabel="Save results" onClose={onClose}>
      {() => <>{order.items.map((item, index) => <TextField key={item.id} name={`values.${index}`} label={item.unit ? `${item.name} (${item.unit})` : item.name} hint={showRange(item) ? `Normal range ${showRange(item)}` : undefined} />)}</>}
    </FormDialog>
  );
}
