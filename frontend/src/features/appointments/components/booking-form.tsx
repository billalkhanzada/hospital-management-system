"use client";
import { AppForm } from "@/components/forms/app-form";
import { FormActions, SelectField, TextareaField, TextField } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { toOptions } from "@/constants/labels";
import { KEYS } from "@/constants/query-keys";
import { useActiveLocation, useCurrentUser } from "@/features/auth/hooks";
import { useDoctorOptions } from "@/features/doctors/hooks";
import { PatientPicker } from "@/features/patients/components/patient-picker";
import { useSave } from "@/hooks/use-save";
import type { PatientRef } from "@/types/api";
import { localDay } from "@/utils/format";
import { bookingSchema, DURATIONS, rescheduleSchema } from "../schema";
import { bookAppointment, rescheduleAppointment } from "../service";
import { MODE_LABELS, TYPE_LABELS, type Appointment } from "../types";
import { SlotPicker } from "./slot-picker";

type TimingValues = { doctorId: string; locationId: string; date: string; duration: string; startsAt: string };
type TimingProps = { values: TimingValues; setFieldValue: (name: string, value: string) => unknown; timezone: string; appointmentId?: string };

// Location, doctor, date and time. Changing one clears the chosen time.
function TimingFields({ values, setFieldValue, timezone, appointmentId }: TimingProps) {
  const { locations } = useActiveLocation();
  const doctors = useDoctorOptions(values.locationId, Boolean(values.locationId));
  const clearTime = (): void => { void setFieldValue("startsAt", ""); };
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField name="locationId" label="Location" required placeholder="Choose a location" options={locations.map((item) => ({ value: item.id, label: item.name }))} onPick={() => { void setFieldValue("doctorId", ""); clearTime(); }} />
        <SelectField name="doctorId" label="Doctor" required placeholder="Choose a doctor" disabled={!values.locationId} options={doctors} onPick={clearTime} />
        <TextField name="date" label="Date" type="date" required min={localDay(new Date(), timezone)} onPick={clearTime} />
        <SelectField name="duration" label="Length" required options={DURATIONS} onPick={clearTime} />
      </div>
      <SlotPicker {...values} appointmentId={appointmentId} />
    </>
  );
}

const REFRESH = [KEYS.appointments, KEYS.dashboard, KEYS.notifications];

export function BookingDialog({ patient, day, onClose }: { patient?: PatientRef; day?: string; onClose: () => void }) {
  const { locationId, timezone } = useActiveLocation();
  const { hasVideo } = useCurrentUser().organization;
  const book = useSave({ save: bookAppointment, refresh: REFRESH, success: "Appointment booked", showError: false });
  const today = localDay(new Date(), timezone);
  const initialValues = { patientId: patient?.id ?? "", locationId: locationId ?? "", doctorId: "", date: day && day > today ? day : today, duration: "30", startsAt: "", type: "CONSULTATION", reason: "", mode: "IN_PERSON" };
  return (
    <Modal title="Book appointment" onClose={onClose}>
      <AppForm
        initialValues={initialValues} schema={bookingSchema}
        onSubmit={async ({ patientId, locationId: place, doctorId, startsAt, type, reason, duration, mode }) => {
          await book.mutateAsync({ patientId, locationId: place, doctorId, startsAt, type, reason, mode, duration: Number(duration) });
          onClose();
        }}
      >
        {(form) => (
          <>
            <PatientPicker name="patientId" label="Patient" required initial={patient} />
            <TimingFields values={form.values} setFieldValue={form.setFieldValue} timezone={timezone} />
            <div className="grid gap-4 sm:grid-cols-2"><SelectField name="type" label="Type" required options={toOptions(TYPE_LABELS)} />{hasVideo && <SelectField name="mode" label="How" required options={toOptions(MODE_LABELS)} />}</div>
            <TextareaField name="reason" label="Reason" rows={2} />
            <FormActions><Button variant="secondary" onClick={onClose}>Go back</Button><Button type="submit" isLoading={form.isSubmitting}>Book appointment</Button></FormActions>
          </>
        )}
      </AppForm>
    </Modal>
  );
}

export function RescheduleDialog({ appointment, onClose }: { appointment: Appointment; onClose: () => void }) {
  const move = useSave({ save: rescheduleAppointment, refresh: REFRESH, success: "Appointment moved", showError: false });
  const { timezone } = appointment.location;
  const today = localDay(new Date(), timezone);
  const current = localDay(appointment.startsAt, timezone);
  const minutes = (Date.parse(appointment.endsAt) - Date.parse(appointment.startsAt)) / 60_000;
  const initialValues = { locationId: appointment.location.id, doctorId: appointment.doctor.id, date: current > today ? current : today, duration: String(minutes), startsAt: "" };
  return (
    <Modal title="Move appointment" onClose={onClose}>
      <AppForm
        initialValues={initialValues} schema={rescheduleSchema}
        onSubmit={async ({ locationId, doctorId, startsAt, duration }) => { await move.mutateAsync({ id: appointment.id, locationId, doctorId, startsAt, duration: Number(duration) }); onClose(); }}
      >
        {(form) => (
          <>
            <TimingFields values={form.values} setFieldValue={form.setFieldValue} timezone={timezone} appointmentId={appointment.id} />
            <FormActions><Button variant="secondary" onClick={onClose}>Go back</Button><Button type="submit" isLoading={form.isSubmitting}>Move appointment</Button></FormActions>
          </>
        )}
      </AppForm>
    </Modal>
  );
}
