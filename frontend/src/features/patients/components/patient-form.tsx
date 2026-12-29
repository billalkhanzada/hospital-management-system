"use client";
import { useText } from "@/i18n/use-text";
import { AppForm } from "@/components/forms/app-form";
import { FormActions, SelectField, TextareaField, TextField } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { toOptions } from "@/constants/labels";
import { KEYS } from "@/constants/query-keys";
import { useActiveLocation } from "@/features/auth/hooks";
import { useSave } from "@/hooks/use-save";
import { patientSchema } from "../schema";
import { createPatient, updatePatient } from "../service";
import { CHANNEL_LABELS, GENDER_LABELS, LANGUAGE_LABELS, type Patient, type PatientInput } from "../types";

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((value) => ({ value, label: value }));
const TEXT_FIELDS = ["firstName", "lastName", "gender", "phone", "email", "address", "city", "bloodGroup", "emergencyName", "emergencyPhone", "emergencyRelation", "guardianName", "guardianPhone", "guardianRelation", "externalId", "notes"] as const;

const toValues = (patient: Patient | undefined, locationId: string): PatientInput => ({
  ...(Object.fromEntries(TEXT_FIELDS.map((key) => [key, patient?.[key] ?? ""])) as Record<(typeof TEXT_FIELDS)[number], string>), dateOfBirth: patient?.dateOfBirth.slice(0, 10) ?? "", locationId: patient?.locationId ?? locationId,
  messageChannel: patient?.messageChannel ?? "EMAIL", language: patient?.language ?? "EN",
});

type PatientFormProps = { patient?: Patient; onClose: () => void; onCreated?: (id: string) => void };

export function PatientFormDialog({ patient, onClose, onCreated }: PatientFormProps) {
  const { say } = useText();
  const { locationId, locations } = useActiveLocation();
  const refresh = [KEYS.patients, KEYS.dashboard];
  const create = useSave({ save: createPatient, refresh, success: "Patient registered", showError: false });
  const update = useSave({ save: updatePatient, refresh, success: "Patient saved", showError: false });
  const submit = async (values: PatientInput): Promise<void> => {
    if (patient) await update.mutateAsync({ id: patient.id, ...values });
    else onCreated?.((await create.mutateAsync(values)).id);
    onClose();
  };
  // A patient's home may be a location this person cannot switch to.
  const places = [...locations.map((item) => ({ value: item.id, label: item.name })), ...(patient && !locations.some((item) => item.id === patient.locationId) ? [{ value: patient.locationId, label: patient.location.name }] : [])];
  return (
    <Modal title={patient ? "Edit patient" : "Register patient"} onClose={onClose} width="lg">
      <AppForm initialValues={toValues(patient, locationId ?? "")} schema={patientSchema} onSubmit={submit}>
        {(form) => (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField name="firstName" label="First name" required /><TextField name="lastName" label="Last name" required />
              <TextField name="dateOfBirth" label="Date of birth" type="date" required /><SelectField name="gender" label="Gender" required placeholder="Choose" options={toOptions(GENDER_LABELS)} />
              <TextField name="phone" label="Phone" type="tel" required /><TextField name="email" label="Email" type="email" />
              <SelectField name="locationId" label="Home location" required placeholder="Choose a location" options={places} /><SelectField name="bloodGroup" label="Blood group" placeholder="Not known" options={BLOOD_GROUPS} />
              <TextField name="address" label="Address" /><TextField name="city" label="City" />
              <SelectField name="messageChannel" label="Send messages by" required options={toOptions(CHANNEL_LABELS)} hint="Email goes by itself. Staff send WhatsApp messages by hand." /><SelectField name="language" label="Message language" required options={toOptions(LANGUAGE_LABELS)} />
            </div>
            <h3 className="border-t border-line pt-5 font-bold">{say("Emergency contact")}</h3>
            <div className="grid gap-4 sm:grid-cols-3"><TextField name="emergencyName" label="Name" /><TextField name="emergencyPhone" label="Emergency phone" type="tel" /><TextField name="emergencyRelation" label="Relationship" /></div>
            <h3 className="border-t border-line pt-5 font-bold">{say("Parent or guardian")}</h3>
            <div className="grid gap-4 sm:grid-cols-3"><TextField name="guardianName" label="Guardian name" /><TextField name="guardianPhone" label="Guardian phone" type="tel" /><TextField name="guardianRelation" label="Guardian relationship" /></div>
            <TextField name="externalId" label="ID in another system" hint="The patient number from your other software, if there is one" />
            <TextareaField name="notes" label="Front desk notes" hint="Do not write clinical information here. Reception can read this." />
            <FormActions><Button variant="secondary" onClick={onClose}>Go back</Button><Button type="submit" isLoading={form.isSubmitting}>{patient ? "Save patient" : "Register patient"}</Button></FormActions>
          </>
        )}
      </AppForm>
    </Modal>
  );
}
