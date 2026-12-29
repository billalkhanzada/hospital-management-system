"use client";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import * as Yup from "yup";
import { FormDialog } from "@/components/forms/form-dialog";
import { SelectField, TextareaField, TextField } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { toOptions } from "@/constants/labels";
import { KEYS } from "@/constants/query-keys";
import { useClinicalAi } from "@/features/ai/service";
import { useActiveLocation, usePermissions } from "@/features/auth/hooks";
import { useActiveItems } from "@/features/catalogs/hooks";
import { PatientPicker } from "@/features/patients/components/patient-picker";
import { useSave } from "@/hooks/use-save";
import { useText } from "@/i18n/use-text";
import type { PatientRef } from "@/types/api";
import { chosen, numberIn, optional, required } from "@/utils/validation";
import { DocumentChoice } from "./document-choice";
import { AUTHORIZATION_LABELS, draftRequest, fetchGaps, saveAuthorization, type Authorization } from "../service";

const schema = Yup.object({
  patientId: chosen("Patient"), locationId: chosen("Location"), service: required("Service", 255), status: chosen("Status"),
  number: optional("Authorization number", 60).when("status", { is: "APPROVED", then: (rule) => rule.required("Enter the number from the insurer") }), visitsApproved: numberIn("Approved visits", 1, 999), hoursApproved: numberIn("Approved hours", 0.25, 9999, false),
  endsOn: Yup.string().test("order", "Last day must not be before the first day", (value, context) => !value || !context.parent.startsOn || value >= context.parent.startsOn), letter: optional("Request letter", 20_000),
});

// One request to the insurer. The AI only drafts it. Staff check, send and approve it.
export function AuthorizationDialog({ item, patient, onClose }: { item?: Authorization; patient?: PatientRef; onClose: () => void }) {
  const { say } = useText();
  const { locations, locationId } = useActiveLocation();
  const insurers = useActiveItems("insurers");
  const hasAi = useClinicalAi();
  const { can } = usePermissions();
  const canDraft = hasAi && can("encounters.view") && can("patients.documents");
  const [documentIds, setDocumentIds] = useState<string[]>([]);
  const [aiGaps, setAiGaps] = useState(item?.gaps ?? "");
  const gaps = useQuery({ queryKey: [KEYS.authorizations, "gaps", item?.id], queryFn: () => fetchGaps(item?.id ?? ""), enabled: Boolean(item) });
  const draft = useSave({ save: draftRequest, refresh: [KEYS.authorizations], success: "Draft ready. Please check every line." });
  const initialValues = {
    patientId: item?.patientId ?? patient?.id ?? "", locationId: item?.locationId ?? locationId ?? "", insurerId: item?.insurerId ?? "", service: item?.service ?? "", status: (item?.status ?? "DRAFT") as string, number: item?.number ?? "", visitsApproved: String(item?.visitsApproved ?? ""), hoursApproved: item?.hoursApproved ?? "", startsOn: item?.startsOn?.slice(0, 10) ?? "", endsOn: item?.endsOn?.slice(0, 10) ?? "", letter: item?.letter ?? "",
  };
  const missing = [...new Set([...(gaps.data ?? []), ...aiGaps.split("\n").filter(Boolean)])];
  return (
    <FormDialog title={item ? "Edit approval" : "New approval request"} width="lg" initialValues={initialValues} schema={schema} save={(values) => saveAuthorization({ id: item?.id, ...values })} refresh={[KEYS.authorizations, KEYS.billingChecks]} success="Approval saved" submitLabel="Save approval" onClose={onClose}>
      {(form) => (
        <>
          <PatientPicker name="patientId" label="Patient" required initial={item?.patient ?? patient} />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField name="service" label="Service" required className="sm:col-span-2" />
            <SelectField name="insurerId" label="Insurer" placeholder="Any insurer" options={insurers.map((row) => ({ value: row.id, label: row.name }))} /><SelectField name="locationId" label="Location" required placeholder="Choose a location" options={locations.map((row) => ({ value: row.id, label: row.name }))} />
            <SelectField name="status" label="Status" required options={toOptions(AUTHORIZATION_LABELS)} /><TextField name="number" label="Authorization number" required={form.values.status === "APPROVED"} />
            <TextField name="visitsApproved" label="Approved visits" inputMode="numeric" /><TextField name="hoursApproved" label="Approved hours" inputMode="decimal" /><TextField name="startsOn" label="First day" type="date" /><TextField name="endsOn" label="Last day" type="date" />
          </div>
          {missing.length > 0 && <div className="rounded-control bg-warn-tint px-3.5 py-2.5 text-sm text-warn"><p className="font-semibold">{say("Still missing for the request")}</p><ul className="mt-1 list-disc ps-5">{missing.map((text) => <li key={text}>{say(text)}</li>)}</ul></div>}
          <TextareaField name="letter" label="Request letter" rows={8} hint="Replace the names in square brackets before you send it" />
          {item && canDraft && <DocumentChoice patientId={item.patientId} chosen={documentIds} onChange={setDocumentIds} />}
          {item && canDraft && <Button variant="secondary" isLoading={draft.isPending} onClick={() => draft.mutate({ id: item.id, documentIds }, { onSuccess: (result) => { void form.setFieldValue("letter", result.letter); setAiGaps(result.gaps); } })}>Draft with AI</Button>}
          {!item && <p className="text-sm text-ink-soft">{say("Save first. Then you can see what is missing and draft the letter.")}</p>}
        </>
      )}
    </FormDialog>
  );
}
