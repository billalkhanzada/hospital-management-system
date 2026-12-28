"use client";
import { useState } from "react";
import * as Yup from "yup";
import { AppForm } from "@/components/forms/app-form";
import { FormActions, SelectField, TextField } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Modal } from "@/components/ui/modal";
import { toOptions } from "@/constants/labels";
import { KEYS } from "@/constants/query-keys";
import { MANUAL_METHODS, type Invoice } from "@/features/billing/types";
import { useSave } from "@/hooks/use-save";
import { formatMoney } from "@/utils/format";
import { chosen, money, optional, required } from "@/utils/validation";
import { recordMovement, type MovementInput } from "../service";

type MovementDialogProps = { invoice: Invoice; kind: "PAYMENT" | "REFUND"; currency: string; onClose: () => void };
type Values = { amount: string; method: string; reference: string; reason: string };

// Records a payment, or a refund after a second confirmation.
export function MovementDialog({ invoice, kind, currency, onClose }: MovementDialogProps) {
  const isRefund = kind === "REFUND";
  const limit = Number(isRefund ? invoice.paid : invoice.balance);
  // One key per opened dialog, so retrying never records the money twice.
  const [requestKey] = useState(() => crypto.randomUUID());
  const [pending, setPending] = useState<MovementInput | null>(null);
  const save = useSave({ save: recordMovement, refresh: [KEYS.invoices, KEYS.dashboard, KEYS.reports, KEYS.patientPlans], success: isRefund ? "Refund recorded" : "Payment recorded", showError: isRefund });
  const schema = Yup.object({
    amount: money("Amount").test("range", `Enter an amount up to ${formatMoney(limit, currency)}`, (value) => Number(value) > 0 && Number(value) <= limit), method: chosen("Method"), reference: optional("Reference", 100), reason: isRefund ? required("Reason", 255) : Yup.string(),
  });
  const submit = async (values: Values): Promise<void> => {
    const input = { ...values, invoiceId: invoice.id, kind, requestKey };
    if (isRefund) return setPending(input);
    await save.mutateAsync(input);
    onClose();
  };
  if (pending) {
    return (
      <ConfirmDialog title={`Refund ${formatMoney(pending.amount, currency)}?`} confirmLabel="Record refund" isDanger isLoading={save.isPending} onClose={() => setPending(null)} onConfirm={() => save.mutate(pending, { onSuccess: onClose })}>
        This records money returned for {invoice.invoiceNumber} and raises its balance. It does not move money at a bank or card provider.
      </ConfirmDialog>
    );
  }
  return (
    <Modal title={isRefund ? "Record refund" : "Record payment"} onClose={onClose} width="sm">
      <AppForm initialValues={{ amount: limit.toFixed(2), method: "CASH", reference: "", reason: "" }} schema={schema} onSubmit={submit}>
        {(form) => (
          <>
            <TextField name="amount" label={`Amount (${currency})`} inputMode="decimal" required /><SelectField name="method" label="Method" required options={toOptions(MANUAL_METHODS)} />
            <TextField name="reference" label="Reference" hint="Receipt or transfer number. Never a card number." />{isRefund && <TextField name="reason" label="Reason" required />}
            <FormActions><Button variant="secondary" onClick={onClose}>Go back</Button><Button type="submit" isLoading={form.isSubmitting}>{isRefund ? "Continue" : "Record payment"}</Button></FormActions>
          </>
        )}
      </AppForm>
    </Modal>
  );
}
