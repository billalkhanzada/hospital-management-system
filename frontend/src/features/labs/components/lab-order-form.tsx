"use client";
import * as Yup from "yup";
import { CheckboxGroup, SelectField, TextareaField } from "@/components/forms/fields";
import { FormDialog } from "@/components/forms/form-dialog";
import { KEYS } from "@/constants/query-keys";
import { useActiveLocation } from "@/features/auth/hooks";
import { useActiveItems } from "@/features/catalogs/hooks";
import { PatientPicker } from "@/features/patients/components/patient-picker";
import type { PatientRef } from "@/types/api";
import { chosen, optional } from "@/utils/validation";
import { createLabOrder } from "../service";

const schema = Yup.object({ patientId: chosen("Patient"), locationId: chosen("Location"), testIds: Yup.array().min(1, "Choose at least one test"), notes: optional("Notes", 500) });
type LabOrderDialogProps = { patient?: PatientRef; encounterId?: string; locationId?: string; onClose: () => void };

// Orders tests from the clinic's own list, during a visit or on its own.
export function LabOrderDialog({ patient, encounterId, locationId, onClose }: LabOrderDialogProps) {
  const active = useActiveLocation();
  const tests = useActiveItems("lab-tests");
  const initialValues = { patientId: patient?.id ?? "", locationId: locationId ?? active.locationId ?? (active.locations.length === 1 ? (active.locations[0]?.id ?? "") : ""), testIds: [] as string[], notes: "" };
  return (
    <FormDialog title="Order lab tests" initialValues={initialValues} schema={schema} save={(values) => createLabOrder({ ...values, encounterId })} refresh={[KEYS.labs]} success="Lab tests ordered" submitLabel="Order tests" onClose={onClose}>
      {() => (
        <>
          {!patient && <PatientPicker name="patientId" label="Patient" required />}
          {!locationId && <SelectField name="locationId" label="Location" required placeholder="Choose a location" options={active.locations.map((item) => ({ value: item.id, label: item.name }))} />}
          <CheckboxGroup name="testIds" label="Tests" required options={tests.map((test) => ({ value: test.id, label: test.name }))} />
          <TextareaField name="notes" label="Notes for the lab" rows={2} />
        </>
      )}
    </FormDialog>
  );
}
