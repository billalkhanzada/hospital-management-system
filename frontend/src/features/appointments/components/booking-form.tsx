"use client";
import { useState } from "react";
import { AppForm } from "@/components/forms/app-form";
import { FormActions, SelectField, TextareaField, TextField } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { KEYS } from "@/constants/query-keys";
import { useActiveLocation } from "@/features/auth/hooks";
import { useDoctorOptions } from "@/features/doctors/hooks";
import { PatientPicker } from "@/features/patients/components/patient-picker";
import { useRoomOptions, useVisitTypes } from "@/features/visit-types/hooks";
import { useSave } from "@/hooks/use-save";
import type { PatientRef } from "@/types/api";
import { toast } from "@/stores/toast-store";
import { formatDay, localDay } from "@/utils/format";
import { bookingSchema, REPEAT_OPTIONS, rescheduleSchema, toDurations } from "../schema";
import { bookAppointment, rescheduleAppointment } from "../service";
import type { Appointment } from "../types";
import type { Opening } from "./day-calendar";
import { NextOpenings } from "./next-openings";
import { SlotPicker } from "./slot-picker";

type TimingValues = { visitTypeId: string; roomId: string; doctorId: string; locationId: string; date: string; duration: string; startsAt: string };
type TimingProps = { values: TimingValues; setFieldValue: (name: string, value: string) => unknown; timezone: string; appointmentId?: string; wantedTime?: number };

// Location, doctor, date and time. Changing one clears the chosen time.
function TimingFields({ values, setFieldValue, timezone, appointmentId, wantedTime }: TimingProps) {
  const { locations } = useActiveLocation();
  const doctors = useDoctorOptions(values.locationId, Boolean(values.locationId));
  const rooms = useRoomOptions(values.locationId);
  const type = useVisitTypes().data?.find((item) => item.id === values.visitTypeId);
  const offered = type?.doctors.length ? doctors.filter((option) => type.doctors.some((doctor) => doctor.id === option.value)) : doctors;
  const clearTime = (): void => { void setFieldValue("startsAt", ""); };
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField name="locationId" label="Location" required placeholder="Choose a location" options={locations.map((item) => ({ value: item.id, label: item.name }))} onPick={() => { void setFieldValue("doctorId", ""); void setFieldValue("roomId", ""); clearTime(); }} />
        <SelectField name="doctorId" label="Doctor" required placeholder="Choose a doctor" disabled={!values.locationId} options={offered} onPick={clearTime} />
        <TextField name="date" label="Date" type="date" required min={localDay(new Date(), timezone)} onPick={clearTime} />
        <SelectField name="duration" label="Length" required options={toDurations(values.duration)} onPick={clearTime} />
        {rooms.length > 0 && <SelectField name="roomId" label="Room" placeholder={type?.needsRoom ? "Any free room" : "No room"} options={rooms} />}
      </div>
      <SlotPicker doctorId={values.doctorId} locationId={values.locationId} date={values.date} duration={values.duration} visitTypeId={values.visitTypeId} appointmentId={appointmentId} wantedTime={wantedTime} />
    </>
  );
}

const REFRESH = [KEYS.appointments, KEYS.dashboard, KEYS.notifications];

export function BookingDialog({ patient, day, opening, onClose }: { patient?: PatientRef; day?: string; opening?: Opening; onClose: () => void }) {
  const { locationId, timezone } = useActiveLocation();
  const book = useSave({ save: bookAppointment, refresh: REFRESH, success: "Appointment booked", showError: false });
  const today = localDay(new Date(), timezone);
  const initialValues = { patientId: patient?.id ?? "", visitTypeId: "", roomId: "", locationId: opening?.locationId ?? locationId ?? "", doctorId: opening?.doctorId ?? "", date: day && day > today ? day : today, duration: "30", startsAt: "", reason: "", everyWeeks: "", times: "6" };
  const { data: types = [] } = useVisitTypes();
  const [showOpenings, setShowOpenings] = useState(false);
  return (
    <Modal title="Book appointment" onClose={onClose}>
      <AppForm
        initialValues={initialValues} schema={bookingSchema}
        onSubmit={async ({ patientId, locationId: place, doctorId, startsAt, reason, duration, visitTypeId, roomId, everyWeeks, times }) => {
          const { skipped } = await book.mutateAsync({ patientId, locationId: place, doctorId, startsAt, visitTypeId, roomId, reason, duration: Number(duration), repeat: everyWeeks ? { everyWeeks: Number(everyWeeks), times: Number(times) } : undefined });
          if (skipped.length) toast.error(`These days were taken and not booked: ${skipped.map((date) => formatDay(date)).join(", ")}`);
          onClose();
        }}
      >
        {(form) => (
          <>
            <PatientPicker name="patientId" label="Patient" required initial={patient} />
            <SelectField name="visitTypeId" label="Visit type" required placeholder="Choose a visit type" options={types.filter((type) => type.isActive).map((type) => ({ value: type.id, label: type.name }))} onPick={(id) => { void form.setFieldValue("duration", String(types.find((type) => type.id === id)?.minutes ?? 30)); void form.setFieldValue("startsAt", ""); }} />
            <Button variant="secondary" size="sm" disabled={!form.values.visitTypeId} aria-expanded={showOpenings} onClick={() => setShowOpenings(!showOpenings)}>Find the next free time</Button>
            {showOpenings && form.values.visitTypeId && (
              <NextOpenings
                visitTypeId={form.values.visitTypeId} doctorId={form.values.doctorId} from={form.values.date}
                onPick={({ startsAt, doctor, location }) => { void form.setValues({ ...form.values, locationId: location.id, doctorId: doctor.id, date: localDay(startsAt, location.timezone), startsAt, roomId: "" }); setShowOpenings(false); }}
              />
            )}
            <TimingFields values={form.values} setFieldValue={form.setFieldValue} timezone={timezone} wantedTime={opening?.minutes} />
            <div className="grid gap-4 sm:grid-cols-2">
              <SelectField name="everyWeeks" label="Repeat" options={REPEAT_OPTIONS} />
              {form.values.everyWeeks && <SelectField name="times" label="Number of visits" options={Array.from({ length: 25 }, (_, index) => ({ value: String(index + 2), label: String(index + 2) }))} />}
            </div>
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
  const initialValues = { visitTypeId: appointment.visitType?.id ?? "", roomId: appointment.room?.id ?? "", locationId: appointment.location.id, doctorId: appointment.doctor.id, date: current > today ? current : today, duration: String(minutes), startsAt: "" };
  return (
    <Modal title="Move appointment" onClose={onClose}>
      <AppForm
        initialValues={initialValues} schema={rescheduleSchema}
        onSubmit={async ({ locationId, doctorId, startsAt, roomId, duration }) => { await move.mutateAsync({ id: appointment.id, locationId, doctorId, startsAt, roomId, duration: Number(duration) }); onClose(); }}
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
