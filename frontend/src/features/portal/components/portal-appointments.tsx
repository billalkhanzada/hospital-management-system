"use client";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { AppForm } from "@/components/forms/app-form";
import { FormActions } from "@/components/forms/fields";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Modal } from "@/components/ui/modal";
import { Panel } from "@/components/ui/panel";
import { EmptyState, QueryView } from "@/components/ui/states";
import { KEYS } from "@/constants/query-keys";
import { STATUS_LABELS, STATUS_TONES } from "@/features/appointments/types";
import { JoinVideo } from "@/features/public/components/appointment-link";
import { emptyVisit, VisitFields } from "@/features/public/components/visit-fields";
import { visitSchema } from "@/features/public/schema";
import { fetchClinicPage } from "@/features/public/service";
import { useNow } from "@/hooks/use-now";
import { useSave } from "@/hooks/use-save";
import { useText } from "@/i18n/use-text";
import { formatDateTime, fullName } from "@/utils/format";
import { bookFromPortal, cancelFromPortal, fetchPortalAppointments } from "../service";
import type { PortalAppointment, PortalHome } from "../types";

type PortalProps = { home: PortalHome; patientId: string };

export function PortalAppointments({ home, patientId }: PortalProps) {
  const { say } = useText();
  const now = useNow();
  const [isBooking, setIsBooking] = useState(false);
  const [cancelling, setCancelling] = useState<PortalAppointment | null>(null);
  const query = useQuery({ queryKey: [KEYS.portal, "appointments"], queryFn: fetchPortalAppointments });
  const cancel = useSave({ save: cancelFromPortal, refresh: [KEYS.portal], success: "Appointment cancelled" });
  return (
    <Panel title="Appointments" flush actions={home.clinic.onlineBookingOn && <Button size="sm" onClick={() => setIsBooking(true)}>Book a visit</Button>}>
      <QueryView query={query} isEmpty={(rows) => !rows.some((row) => row.patientId === patientId)} empty={<EmptyState title="No appointments yet" />}>
        {(rows) => (
          <ul className="divide-y divide-line">
            {rows.filter((row) => row.patientId === patientId).map((row) => (
              <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-5">
                <div><p className="font-semibold">{formatDateTime(row.startsAt, row.location.timezone)}</p><p className="text-sm text-ink-soft">{say("Dr.")}{" "}{fullName(row.doctor)}, {row.mode === "VIDEO" ? say("Video visit") : [row.location.name, row.location.address].filter(Boolean).join(", ")}</p></div>
                <div className="flex flex-wrap items-center gap-2"><Badge tone={STATUS_TONES[row.status]}>{STATUS_LABELS[row.status]}</Badge>{row.videoLink && <JoinVideo href={row.videoLink} />}{row.status === "SCHEDULED" && Date.parse(row.startsAt) > now && <Button size="sm" variant="secondary" onClick={() => setCancelling(row)}>Cancel</Button>}</div>
              </li>
            ))}
          </ul>
        )}
      </QueryView>
      {isBooking && <BookDialog slug={home.clinic.slug} patientId={patientId} onClose={() => setIsBooking(false)} />}
      {cancelling && <ConfirmDialog title="Cancel this appointment?" confirmLabel="Cancel appointment" isDanger isLoading={cancel.isPending} onClose={() => setCancelling(null)} onConfirm={() => cancel.mutate(cancelling.id, { onSettled: () => setCancelling(null) })}>The time becomes free for another patient.</ConfirmDialog>}
    </Panel>
  );
}

function BookDialog({ slug, patientId, onClose }: { slug: string; patientId: string; onClose: () => void }) {
  const query = useQuery({ queryKey: [KEYS.public, "clinic", slug], queryFn: () => fetchClinicPage(slug) });
  const book = useSave({ save: bookFromPortal, refresh: [KEYS.portal, KEYS.public], success: "Your visit is booked", showError: false });
  return (
    <Modal title="Book a visit" onClose={onClose}>
      <QueryView query={query}>
        {(clinic) => (
          <AppForm initialValues={emptyVisit(clinic)} schema={visitSchema} onSubmit={async ({ doctorId, locationId, startsAt, mode, reason }) => { await book.mutateAsync({ patientId, doctorId, locationId, startsAt, mode, reason }); onClose(); }}>
            {(form) => <><VisitFields clinic={clinic} values={form.values} /><FormActions><Button variant="secondary" onClick={onClose}>Go back</Button><Button type="submit" isLoading={form.isSubmitting}>Book this visit</Button></FormActions></>}
          </AppForm>
        )}
      </QueryView>
    </Modal>
  );
}
