"use client";
import { useQuery } from "@tanstack/react-query";
import * as Yup from "yup";
import { AppForm } from "@/components/forms/app-form";
import { FormActions, TextareaField, TextField } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { KEYS } from "@/constants/query-keys";
import { usePermissions } from "@/features/auth/hooks";
import { fetchPolicies } from "@/features/insurance/service";
import { useSave } from "@/hooks/use-save";
import { useText } from "@/i18n/use-text";
import { toast } from "@/stores/toast-store";
import { optional, required } from "@/utils/validation";
import { readDocument, saveDocumentDetails } from "../service";
import type { PatientDocument } from "../types";
import { Picture } from "./picture";

type DetailField = { name: string; label: string; type?: "date" | "long" };
// What staff can take over from each kind of document.
export const DETAIL_FIELDS: Partial<Record<PatientDocument["category"], DetailField[]>> = {
  INSURANCE_CARD: [{ name: "insurer", label: "Insurance company" }, { name: "policyNumber", label: "Policy number" }, { name: "expiresOn", label: "Policy last day", type: "date" }, { name: "memberName", label: "Name on the card" }],
  REFERRAL: [{ name: "referredBy", label: "Referred by" }, { name: "referredTo", label: "Referred to" }, { name: "referredOn", label: "Date", type: "date" }, { name: "diagnosis", label: "Diagnosis" }, { name: "reason", label: "Reason", type: "long" }],
};

type Values = Record<string, string>;

// Reads a card or a referral into fields. A person always checks them before they are saved.
export function DocumentDetails({ patientId, document, onClose }: { patientId: string; document: PatientDocument; onClose: () => void }) {
  const { say } = useText();
  const { can } = usePermissions();
  const fields = DETAIL_FIELDS[document.category] ?? [];
  const isCard = document.category === "INSURANCE_CARD";
  const isPicture = document.mimeType.startsWith("image/");
  const policies = useQuery({ queryKey: [KEYS.policies, patientId], queryFn: () => fetchPolicies(patientId), enabled: isCard && can("insurance.view") });
  const read = useSave({ save: readDocument, refresh: [] });
  const save = useSave({ save: saveDocumentDetails, refresh: [KEYS.patients, KEYS.policies, KEYS.billingChecks], showError: false });
  const schema = Yup.object(Object.fromEntries(fields.map(({ name, label, type }) => [name, name === "insurer" || name === "policyNumber" ? required(label, name === "insurer" ? 120 : 60) : optional(label, type === "long" ? 1000 : 160)])));
  const submit = async (values: Values): Promise<void> => {
    const { isPolicySaved } = await save.mutateAsync({ patientId, id: document.id, fields: values });
    toast.success(isPolicySaved ? "Details saved. The policy is on the patient's record." : "Details saved");
    if (isCard && !isPolicySaved) toast.error("This insurance company is not in Clinic lists, so no policy was added.");
    onClose();
  };
  return (
    <Modal title={isCard ? "Insurance card details" : "Referral details"} onClose={onClose} width="lg">
      <AppForm initialValues={Object.fromEntries(fields.map(({ name }) => [name, document.details?.[name] ?? ""])) as Values} schema={schema} onSubmit={submit}>
        {(form) => (
          <div className="grid gap-5 sm:grid-cols-2">
            <div>{isPicture ? <Picture patientId={patientId} document={document} /> : <p className="text-ink-soft">{say("Download the PDF to read it, then type the details here.")}</p>}</div>
            <div className="space-y-4">
              {isPicture && can("ai.use") && (
                <div className="rounded-control bg-brand-tint p-3 text-sm">
                  <p className="mb-2">{say("AI can fill in the fields. The picture is sent to the AI service. Check every field before you save.")}</p>
                  <Button size="sm" variant="secondary" isLoading={read.isPending} onClick={() => read.mutate({ patientId, id: document.id }, { onSuccess: (result) => void form.setValues({ ...form.values, ...result.fields }) })}>Read with AI</Button>
                </div>
              )}
              {fields.map(({ name, label, type }) => (type === "long" ? <TextareaField key={name} name={name} label={label} rows={4} /> : <TextField key={name} name={name} label={label} type={type ?? "text"} required={name === "insurer" || name === "policyNumber"} />))}
              {isCard && Boolean(policies.data?.length) && <p className="text-sm text-ink-soft">{say("Saving updates the policy with the same insurance company.")}</p>}
              <FormActions><Button variant="secondary" onClick={onClose}>Go back</Button><Button type="submit" isLoading={form.isSubmitting}>Save checked details</Button></FormActions>
            </div>
          </div>
        )}
      </AppForm>
    </Modal>
  );
}
