"use client";
import { useQuery } from "@tanstack/react-query";
import { useField } from "formik";
import { SelectField, TextareaField, TextField } from "@/components/forms/fields";
import { SlotChoices } from "@/features/appointments/components/slot-picker";
import { SPECIALTY_LABELS } from "@/constants/labels";
import { KEYS } from "@/constants/query-keys";
import { addDays, formatMoney, fullName, localDay } from "@/utils/format";
import { fetchSlots } from "../service";
import type { ClinicPage, VisitChoice } from "../types";

type VisitFieldsProps = { clinic: ClinicPage; values: VisitChoice };

export const emptyVisit = (clinic: ClinicPage, doctorId = ""): VisitChoice => {
  const locations = clinic.doctors.find((doctor) => doctor.id === doctorId)?.locationIds ?? clinic.locations.map((item) => item.id);
  return { visitTypeId: "", locationId: locations.length === 1 ? (locations[0] ?? "") : "", doctorId, date: "", startsAt: "", reason: "" };
};

// Place, doctor, day and free time. Only times the clinic really has are shown.
export function VisitFields({ clinic, values }: VisitFieldsProps) {
  const [, , startsAt] = useField<string>("startsAt");
  const [, , doctorId] = useField<string>("doctorId");
  const clearTime = (): void => { void startsAt.setValue(""); };
  // A visit type without chosen doctors is open to all of them.
  const fits = (typeId: string, id: string): boolean => { const allowed = clinic.visitTypes.find((type) => type.id === typeId)?.doctorIds ?? []; return !allowed.length || allowed.includes(id); };
  const doctors = clinic.doctors.filter((doctor) => (!values.locationId || doctor.locationIds.includes(values.locationId)) && fits(values.visitTypeId, doctor.id));
  const types = clinic.visitTypes.filter((type) => !values.doctorId || fits(type.id, values.doctorId));
  const timezone = clinic.locations.find((item) => item.id === values.locationId)?.timezone ?? "UTC";
  const today = localDay(new Date(), timezone);
  const isReady = Boolean(values.locationId && values.doctorId && /^\d{4}-\d{2}-\d{2}$/.test(values.date));
  const params = { doctorId: values.doctorId, locationId: values.locationId, date: values.date, visitTypeId: values.visitTypeId };
  const query = useQuery({ queryKey: [KEYS.public, "slots", clinic.slug, params], queryFn: ({ signal }) => fetchSlots(clinic.slug, params, signal), enabled: isReady, placeholderData: undefined, staleTime: 0 });
  const clearDoctor = (locationId: string): void => {
    if (!clinic.doctors.find((doctor) => doctor.id === values.doctorId)?.locationIds.includes(locationId)) void doctorId.setValue("");
    clearTime();
  };
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        {clinic.visitTypes.length > 0 && <SelectField name="visitTypeId" label="Kind of visit" placeholder="Not sure" options={types.map((type) => ({ value: type.id, label: `${type.name}, ${type.minutes} min` }))} onPick={clearTime} className="sm:col-span-2" />}
        <SelectField name="locationId" label="Location" required placeholder="Choose a location" options={clinic.locations.map((item) => ({ value: item.id, label: item.name }))} onPick={clearDoctor} />
        <SelectField name="doctorId" label="Doctor" required placeholder="Choose a doctor" options={doctors.map((doctor) => ({ value: doctor.id, label: `Dr. ${fullName(doctor)}, ${SPECIALTY_LABELS[doctor.specialty]}, ${formatMoney(doctor.consultationFee, clinic.currency)}` }))} onPick={clearTime} />
        <TextField name="date" label="Date" type="date" required min={today} max={addDays(today, 90)} onPick={clearTime} />
      </div>
      <SlotChoices query={query} isReady={isReady} />
      <TextareaField name="reason" label="Reason for the visit" rows={2} hint="A few words are enough" />
    </>
  );
}
