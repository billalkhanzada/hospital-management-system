"use client";
import { Video } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Facts } from "@/components/ui/panel";
import { KEYS } from "@/constants/query-keys";
import { STATUS_LABELS, STATUS_TONES } from "@/features/appointments/types";
import { useSave } from "@/hooks/use-save";
import { useText } from "@/i18n/use-text";
import { formatDateTime, fullName } from "@/utils/format";
import { cancelLinkedAppointment, fetchLinkedAppointment } from "../service";
import type { LinkedAppointment } from "../types";
import { LinkPage } from "./link-page";

export function AppointmentLinkScreen() {
  return <LinkPage kind="appointment" load={fetchLinkedAppointment} clinicOf={(data) => data.clinic}>{(data, token) => <Details appointment={data} token={token} />}</LinkPage>;
}

function Details({ appointment, token }: { appointment: LinkedAppointment; token: string }) {
  const { say } = useText();
  const [isCancelling, setIsCancelling] = useState(false);
  const cancel = useSave({ save: () => cancelLinkedAppointment(token), refresh: [KEYS.public], success: "Appointment cancelled" });
  const { location, status } = appointment;
  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-bold">{say("Your appointment")}</h1><Badge tone={STATUS_TONES[status]}>{STATUS_LABELS[status]}</Badge></div>
      <Facts items={[["Name", appointment.patient.firstName], ["Time", formatDateTime(appointment.startsAt, location.timezone)], ["Doctor", `Dr. ${fullName(appointment.doctor)}`], ["Visit type", appointment.mode === "VIDEO" ? "Video visit" : "At the clinic"], ["Location", [location.name, location.address].filter(Boolean).join(", ")], ["Phone", location.phone]]} />
      <div className="mt-8 flex flex-wrap gap-2">
        {appointment.videoLink && <JoinVideo href={appointment.videoLink} />}
        {status === "SCHEDULED" && <Button variant="secondary" onClick={() => setIsCancelling(true)}>Cancel appointment</Button>}
      </div>
      {isCancelling && <ConfirmDialog title="Cancel this appointment?" confirmLabel="Cancel appointment" isDanger isLoading={cancel.isPending} onClose={() => setIsCancelling(false)} onConfirm={() => cancel.mutate(undefined, { onSettled: () => setIsCancelling(false) })}>The time becomes free for another patient.</ConfirmDialog>}
    </>
  );
}

// The video room belongs to another service, so it opens in its own tab.
export function JoinVideo({ href }: { href: string }) {
  const { say } = useText();
  return <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 items-center gap-2 rounded-control bg-brand px-4 text-sm font-semibold text-on-brand hover:brightness-90"><Video className="size-4" aria-hidden /> {say("Join video visit")}</a>;
}
