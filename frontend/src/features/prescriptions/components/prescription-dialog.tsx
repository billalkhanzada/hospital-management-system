"use client";
import { FieldArray } from "formik";
import { Plus } from "@/components/ui/icons";
import { useState } from "react";
import * as Yup from "yup";
import { AppForm } from "@/components/forms/app-form";
import { FormActions, TextareaField, TextField } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { useActiveItems } from "@/features/catalogs/hooks";
import { useAddEntry } from "@/features/clinical-records/hooks";
import { toApiError } from "@/lib/api";
import { optional } from "@/utils/validation";
import { emptyMedicine, medicineItemsSchema, toItemValues } from "../items";
import { MedicineFields } from "./medicine-fields";

const prescriptionSchema = Yup.object({ notes: optional("Notes", 2000), overrideReason: optional("Reason", 255), items: medicineItemsSchema });

// Writes a prescription. The server compares it with allergies, current medicines and known interactions.
export function PrescriptionDialog({ encounterId, onClose }: { encounterId: string; onClose: () => void }) {
  const add = useAddEntry("Prescription saved");
  const templates = useActiveItems("prescription-templates");
  // Only asked for after the server has found something to check.
  const [needsReason, setNeedsReason] = useState(false);
  const submit = async (body: object): Promise<void> => {
    try {
      await add.mutateAsync({ id: encounterId, kind: "prescriptions", body });
      onClose();
    } catch (error) {
      if (toApiError(error).code === "SAFETY_WARNING") setNeedsReason(true);
      throw error;
    }
  };
  return (
    <Modal title="Write prescription" onClose={onClose} width="lg">
      <AppForm initialValues={{ notes: "", overrideReason: "", items: [emptyMedicine()] }} schema={prescriptionSchema} onSubmit={submit}>
        {(form) => (
          <>
            {templates.length > 0 && <Select aria-label="Use a template" value="" placeholder="Use a template" options={templates.map((item) => ({ value: item.id, label: item.name }))} onChange={(event) => { const template = templates.find((item) => item.id === event.target.value); if (template) void form.setValues({ ...form.values, notes: template.notes ?? "", items: toItemValues(template.items) }); }} className="sm:w-72" />}
            <FieldArray name="items">
              {(list) => (
                <>
                  {form.values.items.map((item, index) => <MedicineFields key={item.key} index={index} canRemove={form.values.items.length > 1} onRemove={() => list.remove(index)} />)}
                  <Button variant="secondary" size="sm" onClick={() => list.push(emptyMedicine())}><Plus className="size-4" aria-hidden /> Add another medicine</Button>
                </>
              )}
            </FieldArray>
            <TextareaField name="notes" label="Notes" rows={2} />
            {needsReason && <div className="rounded-control bg-warn-tint p-4"><TextField name="overrideReason" label="Reason to prescribe anyway" hint="Stays on the record with the warning" /></div>}
            <FormActions><Button variant="secondary" onClick={onClose}>Go back</Button><Button type="submit" isLoading={form.isSubmitting}>Save prescription</Button></FormActions>
          </>
        )}
      </AppForm>
    </Modal>
  );
}
