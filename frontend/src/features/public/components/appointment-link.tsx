"use client";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Facts } from "@/components/ui/panel";
import { KEYS } from "@/constants/query-keys";
import { STATUS_LABELS, STATUS_TONES } from "@/features/appointments/types";
import { useNow } from "@/hooks/use-now";
import { useSave } from "@/hooks/use-save";
import { useText } from "@/i18n/use-text";
import { formatDateTime, fullName } from "@/utils/format";
import { askLinkedMove, cancelLinkedAppointment, confirmLinkedAppointment, fetchLinkedAppointment } from "../service";
import type { LinkedAppointment } from "../types";
import { LinkPage } from "./link-page";

export function AppointmentLinkScreen() {
  return <LinkPage kind="appointment" load={fetchLinkedAppointment} clinicOf={(data) => data.clinic}>{(data, token) => <Details appointment={data} token={token} />}</LinkPage>;
}

function Details({ appointment, token }: { appointment: LinkedAppointment; token: string }) {
  const { say } = useText();
  const [isCancelling, setIsCancelling] = useState(false);
  const cancel = useSave({ save: () => cancelLinkedAppointment(token), refresh: [KEYS.public], success: "Appointment cancelled" });
  const [isMoving, setIsMoving] = useState(false);
  const confirm = useSave({ save: () => confirmLinkedAppointment(token), refresh: [KEYS.public], success: "Thank you, see you then" });
  const move = useSave({ save: (note: string) => askLinkedMove({ token, note }), refresh: [KEYS.public], success: "The clinic will contact you about a new time" });
  const { location, status } = appointment;
  const now = useNow();
  const isOpen = status === "SCHEDULED" && Date.parse(appointment.startsAt) > now;
  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-bold">{say("Your appointment")}</h1><Badge tone={STATUS_TONES[status]}>{STATUS_LABELS[status]}</Badge></div>
      <Facts items={[["Name", appointment.patient.firstName], ["Time", formatDateTime(appointment.startsAt, location.timezone)], ["Doctor", `Dr. ${fullName(appointment.doctor)}`], ["Location", [location.name, location.address].filter(Boolean).join(", ")], ["Phone", location.phone]]} />
      {isOpen && appointment.confirmedAt && <p role="status" className="mt-5 rounded-control bg-good-tint px-4 py-3 font-semibold text-good">{say("You confirmed this appointment.")}</p>}
      {isOpen && appointment.moveAskedAt && <p role="status" className="mt-5 rounded-control bg-warn-tint px-4 py-3 text-warn">{say("You asked for another time. This booking stays until the clinic contacts you.")}</p>}
      <div className="mt-8 flex flex-wrap gap-2">
        {isOpen && !appointment.confirmedAt && <Button isLoading={confirm.isPending} onClick={() => confirm.mutate()}>I will come</Button>}
        {isOpen && !appointment.moveAskedAt && <Button variant="secondary" onClick={() => setIsMoving(true)}>Ask for another time</Button>}
        {isOpen && <Button variant="secondary" onClick={() => setIsCancelling(true)}>Cancel appointment</Button>}
      </div>
      {isMoving && <ConfirmDialog title="Ask for another time" confirmLabel="Send request" reasonLabel="Times that suit you" isLoading={move.isPending} onClose={() => setIsMoving(false)} onConfirm={(note) => move.mutate(note, { onSuccess: () => setIsMoving(false) })}>The clinic calls or writes to you. Your present time stays booked until then.</ConfirmDialog>}
      {isCancelling && <ConfirmDialog title="Cancel this appointment?" confirmLabel="Cancel appointment" isDanger isLoading={cancel.isPending} onClose={() => setIsCancelling(false)} onConfirm={() => cancel.mutate(undefined, { onSettled: () => setIsCancelling(false) })}>The time becomes free for another patient.</ConfirmDialog>}
    </>
  );
}
