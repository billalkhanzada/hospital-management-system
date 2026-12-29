"use client";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AppForm } from "@/components/forms/app-form";
import { FormActions, SelectField, TextareaField } from "@/components/forms/fields";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Modal } from "@/components/ui/modal";
import { Facts } from "@/components/ui/panel";
import { QueryView } from "@/components/ui/states";
import { KEYS } from "@/constants/query-keys";
import { usePermissions } from "@/features/auth/hooks";
import { startEncounter } from "@/features/encounters/service";
import { AppointmentWhatsapp } from "@/features/follow-ups/components/whatsapp";
import { useRoomOptions, useVisitTypeOptions } from "@/features/visit-types/hooks";
import { useNow } from "@/hooks/use-now";
import { useSave } from "@/hooks/use-save";
import { useText } from "@/i18n/use-text";
import { formatDateTime, formatTime, fullName } from "@/utils/format";
import { detailsSchema, startVisitSchema } from "../schema";
import { callPatient, cancelAppointment, fetchAppointment, setAppointmentStatus, updateAppointment } from "../service";
import { STATUS_LABELS, STATUS_TONES, typeLabel, type Appointment } from "../types";
import { AppointmentHistory } from "./appointment-history";
import { RescheduleDialog } from "./booking-form";

type Step = "view" | "cancel-all" | "edit" | "move" | "cancel" | "no-show" | "start" | "whatsapp";
const REFRESH = [KEYS.appointments, KEYS.dashboard];

// Shows one appointment and the actions its status allows.
export function AppointmentDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const query = useQuery({ queryKey: [KEYS.appointments, "detail", id], queryFn: () => fetchAppointment(id), placeholderData: undefined });
  const [step, setStep] = useState<Step>("view");
  const back = (): void => setStep("view");
  const cancel = useSave({ save: cancelAppointment, refresh: REFRESH, success: "Appointment cancelled" });
  const setStatus = useSave({ save: setAppointmentStatus, refresh: REFRESH, success: "Appointment updated" });
  const appointment = query.data;

  if (appointment && step === "move") return <RescheduleDialog appointment={appointment} onClose={back} />;
  if (appointment && step === "edit") return <EditDialog appointment={appointment} onClose={back} />;
  if (appointment && step === "start") return <StartVisitDialog appointment={appointment} onClose={back} />;
  if (appointment && step === "whatsapp") return <AppointmentWhatsapp appointment={appointment} onClose={back} />;
  if (step === "cancel-all") {
    return (
      <ConfirmDialog title="Cancel this and all later visits?" confirmLabel="Cancel all" isDanger reasonLabel="Reason" isLoading={cancel.isPending} onClose={back} onConfirm={(reason) => cancel.mutate({ id, reason, wholeSeries: true }, { onSuccess: onClose })}>
        Every scheduled visit of this repeated booking from this day on is cancelled.
      </ConfirmDialog>
    );
  }
  if (step === "cancel") {
    return (
      <ConfirmDialog title="Cancel this appointment?" confirmLabel="Cancel appointment" isDanger reasonLabel="Reason" isLoading={cancel.isPending} onClose={back} onConfirm={(reason) => cancel.mutate({ id, reason }, { onSuccess: onClose })}>
        The time becomes free for other patients. The appointment stays in the patient&apos;s history.
      </ConfirmDialog>
    );
  }
  if (step === "no-show") {
    return (
      <ConfirmDialog title="Record a no-show?" confirmLabel="Record no-show" isDanger isLoading={setStatus.isPending} onClose={back} onConfirm={() => setStatus.mutate({ id, status: "NO_SHOW" }, { onSuccess: onClose })}>
        Use this when the patient did not arrive. It cannot be undone.
      </ConfirmDialog>
    );
  }
  return (
    <Modal title="Appointment" onClose={onClose}>
      <QueryView query={query}>
        {(data) => <Details appointment={data} isSaving={setStatus.isPending} onStep={setStep} onStatus={(status) => setStatus.mutate({ id, status })} />}
      </QueryView>
    </Modal>
  );
}

type DetailsProps = { appointment: Appointment; isSaving: boolean; onStep: (step: Step) => void; onStatus: (status: "CHECKED_IN" | "COMPLETED") => void };

function Details({ appointment, isSaving, onStep, onStatus }: DetailsProps) {
  const { say } = useText();
  const { can } = usePermissions();
  const call = useSave({ save: callPatient, refresh: REFRESH, success: "Patient called on the waiting room screen" });
  const now = useNow();
  const { status, patient, doctor, location } = appointment;
  const canUpdate = can("appointments.update");
  const isScheduled = status === "SCHEDULED";
  const isWaiting = status === "CHECKED_IN";
  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href={`/patients/${patient.id}`} className="text-xl font-bold hover:underline">{fullName(patient)}</Link>
          <p className="text-ink-soft">{patient.patientNumber}, {patient.phone}</p>
        </div>
        <Badge tone={STATUS_TONES[status]}>{STATUS_LABELS[status]}</Badge>
      </div>
      {isScheduled && appointment.moveAskedAt && <p role="status" className="mb-4 rounded-control bg-warn-tint px-4 py-3 text-warn"><strong>{say("The patient asks for another time:")}</strong> {appointment.moveNote}</p>}
      <Facts items={[
        ...(isScheduled && appointment.confirmedAt ? [["Confirmed by the patient", formatDateTime(appointment.confirmedAt, location.timezone)] as [string, string]] : []),
        ["Time", `${formatDateTime(appointment.startsAt, location.timezone)} to ${formatTime(appointment.endsAt, location.timezone)}`], ["Doctor", `Dr. ${fullName(doctor)}`], ["Location", location.name], ["Visit type", typeLabel(appointment)], ...(appointment.room ? [["Room", appointment.room.name] as [string, string]] : []), ...(appointment.tokenNumber ? [["Token", String(appointment.tokenNumber)] as [string, string]] : []), ["Reason", appointment.reason],
        ...(appointment.cancelReason ? [["Reason for cancelling", appointment.cancelReason] as [string, string]] : []),
      ]} />
      <div className="mt-6 flex flex-wrap gap-2 border-t border-line pt-5">
        {canUpdate && isWaiting && appointment.tokenNumber && <Button variant="secondary" isLoading={call.isPending} onClick={() => call.mutate(appointment.id)}>{appointment.calledAt ? "Call again" : "Call patient"}</Button>}
        {canUpdate && isScheduled && <Button isLoading={isSaving} onClick={() => onStatus("CHECKED_IN")}>Check in</Button>}
        {can("encounters.create") && !appointment.encounterId && (isScheduled || isWaiting || status === "IN_PROGRESS") && <Button variant={isScheduled ? "secondary" : "primary"} onClick={() => onStep("start")}>Start visit</Button>}
        {can("encounters.view") && appointment.encounterId && <ButtonLink href={`/encounters/${appointment.encounterId}`}>Open visit</ButtonLink>}
        {canUpdate && (isWaiting || (status === "IN_PROGRESS" && !appointment.encounterId)) && <Button variant="secondary" isLoading={isSaving} onClick={() => onStatus("COMPLETED")}>Mark completed</Button>}
        {can("billing.create") && (status === "COMPLETED" || status === "IN_PROGRESS") && <ButtonLink variant="secondary" href={`/billing?new=${appointment.id}`}>Create invoice</ButtonLink>}
        {canUpdate && isScheduled && <Button variant="secondary" onClick={() => onStep("move")}>Move</Button>}
        {canUpdate && isScheduled && <Button variant="secondary" onClick={() => onStep("whatsapp")}>Send on WhatsApp</Button>}
        {canUpdate && <Button variant="secondary" onClick={() => onStep("edit")}>Edit details</Button>}
        {canUpdate && isScheduled && Date.parse(appointment.startsAt) < now && <Button variant="secondary" onClick={() => onStep("no-show")}>No-show</Button>}
        {can("appointments.cancel") && (isScheduled || isWaiting) && <Button variant="quiet" className="text-bad" onClick={() => onStep("cancel")}>Cancel appointment</Button>}
        {can("appointments.cancel") && isScheduled && appointment.seriesId && <Button variant="quiet" className="text-bad" onClick={() => onStep("cancel-all")}>Cancel all repeats</Button>}
      </div>
      <AppointmentHistory id={appointment.id} timezone={location.timezone} />
    </>
  );
}

function EditDialog({ appointment, onClose }: { appointment: Appointment; onClose: () => void }) {
  const types = useVisitTypeOptions(appointment.doctor.id);
  const rooms = useRoomOptions(appointment.location.id);
  const save = useSave({ save: updateAppointment, refresh: REFRESH, success: "Appointment saved", showError: false });
  return (
    <Modal title="Edit appointment" onClose={onClose} width="sm">
      <AppForm initialValues={{ visitTypeId: appointment.visitType?.id ?? "", roomId: appointment.room?.id ?? "", reason: appointment.reason ?? "" }} schema={detailsSchema} onSubmit={async (values) => { await save.mutateAsync({ id: appointment.id, ...values }); onClose(); }}>
        {(form) => (
          <>
            <SelectField name="visitTypeId" label="Visit type" required placeholder="Choose a visit type" options={types} />{rooms.length > 0 && <SelectField name="roomId" label="Room" placeholder="No room" options={rooms} />}<TextareaField name="reason" label="Reason" />
            <FormActions><Button variant="secondary" onClick={onClose}>Go back</Button><Button type="submit" isLoading={form.isSubmitting}>Save changes</Button></FormActions>
          </>
        )}
      </AppForm>
    </Modal>
  );
}

function StartVisitDialog({ appointment, onClose }: { appointment: Appointment; onClose: () => void }) {
  const router = useRouter();
  const start = useSave({ save: startEncounter, refresh: [...REFRESH, KEYS.encounters], success: "Visit started", showError: false });
  return (
    <Modal title={`Start visit for ${fullName(appointment.patient)}`} onClose={onClose} width="sm">
      <AppForm
        initialValues={{ chiefComplaint: appointment.reason ?? "" }} schema={startVisitSchema}
        onSubmit={async ({ chiefComplaint }) => { const visit = await start.mutateAsync({ appointmentId: appointment.id, chiefComplaint }); router.push(`/encounters/${visit.id}`); }}
      >
        {(form) => (
          <>
            <TextareaField name="chiefComplaint" label="Main complaint" required rows={2} />
            <FormActions><Button variant="secondary" onClick={onClose}>Go back</Button><Button type="submit" isLoading={form.isSubmitting}>Start visit</Button></FormActions>
          </>
        )}
      </AppForm>
    </Modal>
  );
}
