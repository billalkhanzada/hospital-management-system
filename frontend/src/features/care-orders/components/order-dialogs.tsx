"use client";
import { useState } from "react";
import * as Yup from "yup";
import { FormDialog } from "@/components/forms/form-dialog";
import { SelectField, TextareaField, TextField } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { FileUpload } from "@/components/ui/file-upload";
import { Modal } from "@/components/ui/modal";
import { Facts } from "@/components/ui/panel";
import { toOptions } from "@/constants/labels";
import { KEYS } from "@/constants/query-keys";
import { useActiveLocation, usePermissions } from "@/features/auth/hooks";
import { useSave } from "@/hooks/use-save";
import { downloadFile, toApiError } from "@/lib/api";
import { toast } from "@/stores/toast-store";
import { formatDay } from "@/utils/format";
import { chosen, optional, required } from "@/utils/validation";
import { addResult, createOrder, ORDER_KINDS, ORDER_LABELS, setOrderStatus, type CareOrder } from "../service";

const orderSchema = Yup.object({ kind: chosen("Type"), title: required("What is ordered", 190), sentTo: optional("Sent to", 190), note: optional("Note", 2000), locationId: chosen("Location") });

export function NewOrderDialog({ patientId, encounterId, locationId, onClose }: { patientId: string; encounterId?: string; locationId?: string; onClose: () => void }) {
  const active = useActiveLocation();
  return (
    <FormDialog title="New order or referral" initialValues={{ kind: "REFERRAL", title: "", sentTo: "", note: "", dueOn: "", locationId: locationId ?? active.locationId ?? "" }} schema={orderSchema} save={(values) => createOrder({ patientId, encounterId, ...values })} refresh={[KEYS.careOrders]} success="Order saved" submitLabel="Save order" onClose={onClose}>
      {() => (
        <>
          <div className="grid gap-4 sm:grid-cols-2"><SelectField name="kind" label="Type" required options={toOptions(ORDER_KINDS)} /><TextField name="dueOn" label="Result expected by" type="date" /></div>
          <TextField name="title" label="What is ordered" required /><TextField name="sentTo" label="Sent to" hint="Lab, hospital or specialist" />
          {!locationId && <SelectField name="locationId" label="Location" required placeholder="Choose a location" options={active.locations.map((item) => ({ value: item.id, label: item.name }))} />}
          <TextareaField name="note" label="Note" />
        </>
      )}
    </FormDialog>
  );
}

// One order with its result and the next step.
export function OrderDialog({ order, onClose }: { order: CareOrder; onClose: () => void }) {
  const { can } = usePermissions();
  const [isAdding, setIsAdding] = useState(false);
  const setStatus = useSave({ save: setOrderStatus, refresh: [KEYS.careOrders], success: "Order updated" });
  const move = (status: "SENT" | "REVIEWED" | "CANCELLED"): void => setStatus.mutate({ id: order.id, status }, { onSuccess: onClose });
  const isWaiting = order.status === "ORDERED" || order.status === "SENT";
  const { document } = order;
  if (isAdding) return <ResultDialog id={order.id} onClose={onClose} />;
  return (
    <Modal title={order.title} onClose={onClose}>
      <Facts items={[["Type", ORDER_KINDS[order.kind]], ["Status", ORDER_LABELS[order.status]], ["Sent to", order.sentTo], ["Result expected by", formatDay(order.dueOn)], ["Ordered by", `${order.createdByName}, ${formatDay(order.createdAt)}`], ["Note", order.note], ["Result", order.resultText], ...(order.reviewedByName ? [["Reviewed by", order.reviewedByName] as [string, string]] : [])]} />
      <div className="mt-6 flex flex-wrap gap-2 border-t border-line pt-5">
        {document && can("patients.documents") && <Button variant="secondary" onClick={() => void downloadFile(`/patients/${order.patientId}/documents/${document.id}`, document.fileName).catch((error: unknown) => toast.error(toApiError(error).message))}>Download result</Button>}
        {can("encounters.update") && isWaiting && can("patients.documents") && <Button onClick={() => setIsAdding(true)}>Add result</Button>}
        {can("encounters.update") && order.status === "ORDERED" && <Button variant="secondary" disabled={setStatus.isPending} onClick={() => move("SENT")}>Mark as sent</Button>}
        {can("encounters.sign") && order.status === "RESULT_RECEIVED" && <Button isLoading={setStatus.isPending} onClick={() => move("REVIEWED")}>Mark as reviewed</Button>}
        {can("encounters.update") && isWaiting && <Button variant="quiet" className="text-bad" disabled={setStatus.isPending} onClick={() => move("CANCELLED")}>Cancel order</Button>}
      </div>
    </Modal>
  );
}

function ResultDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  return (
    <FormDialog title="Add result" initialValues={{ resultText: "" }} schema={Yup.object({ resultText: optional("Result", 5000) })} save={({ resultText }) => addResult({ id, resultText, file })} refresh={[KEYS.careOrders, KEYS.patients]} success="Result added" submitLabel="Save result" onClose={onClose}>
      {(form) => <><FileUpload label={file ? file.name : "Choose the result file"} isUploading={form.isSubmitting} onFile={setFile} /><TextareaField name="resultText" label="Result" rows={4} /></>}
    </FormDialog>
  );
}
