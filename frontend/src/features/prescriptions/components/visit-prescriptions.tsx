"use client";
import { FieldArray } from "formik";
import { Plus, X } from "lucide-react";
import { useState } from "react";
import * as Yup from "yup";
import { AppForm } from "@/components/forms/app-form";
import { FormActions, TextareaField, TextField } from "@/components/forms/fields";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Panel } from "@/components/ui/panel";
import { useCurrentUser } from "@/features/auth/hooks";
import { useAddEntry } from "@/features/clinical-records/hooks";
import type { Encounter } from "@/features/encounters/types";
import { optional, required } from "@/utils/validation";
import type { Prescription } from "../service";
import { CancelPrescriptionButton } from "./cancel-prescription";

const EMPTY_ITEM = { medicine: "", dosage: "", frequency: "", durationDays: "", instructions: "" };
const prescriptionSchema = Yup.object({
  notes: optional("Notes", 2000),
  items: Yup.array().of(Yup.object({
    medicine: required("Medicine", 150), dosage: required("Dosage", 80), frequency: required("Frequency", 80), instructions: optional("Instructions", 255),
    durationDays: Yup.number().transform((value: number, original: unknown) => (original === "" ? undefined : value)).typeError("Enter a number").integer("Enter whole days").min(1, "At least 1 day").max(365, "At most 365 days").required("Days are required"),
  })),
});

export function MedicineList({ items }: { items: Prescription["items"] }) {
  return <ul className="space-y-1.5">{items.map((item) => <li key={item.id}><span className="font-semibold">{item.medicine} {item.dosage}</span><span className="text-ink-soft">, {item.frequency.toLowerCase()} for {item.durationDays} {item.durationDays === 1 ? "day" : "days"}{item.instructions && `. ${item.instructions}`}</span></li>)}</ul>;
}

export function VisitPrescriptions({ encounter, canEdit }: { encounter: Encounter; canEdit: boolean }) {
  const { doctorId } = useCurrentUser();
  const [isAdding, setIsAdding] = useState(false);
  return (
    <Panel title="Prescriptions" actions={canEdit && doctorId && <Button size="sm" variant="secondary" onClick={() => setIsAdding(true)}>Write prescription</Button>}>
      {encounter.prescriptions.length ? (
        <ul className="space-y-4 divide-y divide-line">
          {encounter.prescriptions.map((item) => (
            <li key={item.id} className="not-first:pt-4">
              {item.status === "CANCELLED" && <p className="mb-1.5"><Badge tone="bad">Cancelled</Badge> <span className="text-sm text-ink-soft">{item.cancelReason}</span></p>}
              <MedicineList items={item.items} />{item.notes && <p className="mt-1.5 text-sm text-ink-soft">{item.notes}</p>}
              {item.status === "ACTIVE" && <CancelPrescriptionButton id={item.id} />}
            </li>
          ))}
        </ul>
      ) : <p className="text-ink-soft">Nothing prescribed.</p>}
      {isAdding && <PrescriptionDialog encounterId={encounter.id} onClose={() => setIsAdding(false)} />}
    </Panel>
  );
}

function PrescriptionDialog({ encounterId, onClose }: { encounterId: string; onClose: () => void }) {
  const add = useAddEntry("Prescription saved");
  return (
    <Modal title="Write prescription" onClose={onClose} width="lg">
      <AppForm initialValues={{ notes: "", items: [EMPTY_ITEM] }} schema={prescriptionSchema} onSubmit={async (body) => { await add.mutateAsync({ id: encounterId, kind: "prescriptions", body }); onClose(); }}>
        {(form) => (
          <>
            <FieldArray name="items">
              {(list) => (
                <>
                  {form.values.items.map((_, index) => (
                    <fieldset key={index} className="rounded-control border border-line p-4">
                      <legend className="px-1.5 text-sm font-bold">Medicine {index + 1}</legend>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <TextField name={`items.${index}.medicine`} label="Medicine" required /><TextField name={`items.${index}.dosage`} label="Dosage" required placeholder="500 mg" />
                        <TextField name={`items.${index}.frequency`} label="Frequency" required placeholder="Twice a day" /><TextField name={`items.${index}.durationDays`} label="Days" inputMode="numeric" required />
                        <TextField name={`items.${index}.instructions`} label="Instructions" placeholder="After food" className="sm:col-span-2" />
                      </div>
                      {form.values.items.length > 1 && <Button variant="quiet" size="sm" className="mt-3" onClick={() => list.remove(index)}><X className="size-4" aria-hidden /> Remove medicine {index + 1}</Button>}
                    </fieldset>
                  ))}
                  <Button variant="secondary" size="sm" onClick={() => list.push(EMPTY_ITEM)}><Plus className="size-4" aria-hidden /> Add another medicine</Button>
                </>
              )}
            </FieldArray>
            <TextareaField name="notes" label="Notes" rows={2} />
            <FormActions><Button variant="secondary" onClick={onClose}>Go back</Button><Button type="submit" isLoading={form.isSubmitting}>Save prescription</Button></FormActions>
          </>
        )}
      </AppForm>
    </Modal>
  );
}
