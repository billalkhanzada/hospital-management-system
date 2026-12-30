"use client";
import { useText } from "@/i18n/use-text";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Pagination } from "@/components/ui/pagination";
import { PageHeader, Panel } from "@/components/ui/panel";
import { Select } from "@/components/ui/select";
import { EmptyState, QueryView } from "@/components/ui/states";
import { Tabs } from "@/components/ui/tabs";
import { toOptions } from "@/constants/labels";
import { KEYS } from "@/constants/query-keys";
import { useActiveLocation, usePermissions } from "@/features/auth/hooks";
import { useDoctorOptions } from "@/features/doctors/hooks";
import { useRoomOptions } from "@/features/visit-types/hooks";
import { useNow } from "@/hooks/use-now";
import { fullName, localDay } from "@/utils/format";
import { fetchAppointments } from "../service";
import { STATUS_LABELS } from "../types";
import { AppointmentDialog } from "./appointment-dialog";
import { AppointmentTable } from "./appointment-table";
import { BookingDialog } from "./booking-form";
import { CalendarView, type Scope } from "./calendar-view";
import type { Opening } from "./day-calendar";

type View = "day" | "week" | "queue" | "asked" | "all";
const VIEWS: { id: View; label: string }[] = [{ id: "day", label: "Day" }, { id: "week", label: "Week" }, { id: "queue", label: "Waiting queue" }, { id: "asked", label: "Wants another time" }, { id: "all", label: "All appointments" }];

export function AppointmentsScreen() {
  const { can } = usePermissions();
  const { locationId, timezone } = useActiveLocation();
  const today = localDay(new Date(), timezone);
  const [view, setView] = useState<View>(useSearchParams().get("asked") ? "asked" : "day");
  const [day, setDay] = useState(today);
  const [doctorId, setDoctorId] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  // "new" opens an empty form. A place in the calendar fills in the doctor and the time.
  const [booking, setBooking] = useState<Opening | "new" | null>(null);
  const [roomId, setRoomId] = useState("");
  const doctors = useDoctorOptions(locationId);
  const rooms = useRoomOptions(locationId);
  const scope = { locationId, doctorId, roomId };
  const filters = (
    <div className="flex gap-2 max-sm:w-full">
      <Select aria-label="Doctor" value={doctorId} onChange={(event) => setDoctorId(event.target.value)} options={doctors} placeholder="All doctors" className="min-w-0 grow sm:w-52" />
      {rooms.length > 0 && <Select aria-label="Room" value={roomId} onChange={(event) => setRoomId(event.target.value)} options={rooms} placeholder="All rooms" className="min-w-0 grow sm:w-40" />}
    </div>
  );

  return (
    <>
      <PageHeader title="Appointments" actions={can("appointments.create") && <Button onClick={() => setBooking("new")}>Book appointment</Button>} />
      <Tabs label="Calendar view" tabs={VIEWS} active={view} onChange={setView}>
        {view === "day" || view === "week" ? <CalendarView view={view} day={day} today={today} scope={scope} filters={filters} onDay={setDay} onPickDay={(next) => { setDay(next); setView("day"); }} onOpen={setOpenId} onBook={can("appointments.create") ? (opening) => setBooking(opening ?? "new") : undefined} /> : <div className="mb-4">{filters}</div>}
        {view === "queue" && <QueueView today={today} scope={scope} onOpen={setOpenId} />}
        {view === "asked" && <AskedView scope={scope} onOpen={setOpenId} />}
        {view === "all" && <AllView scope={scope} onOpen={setOpenId} />}
      </Tabs>
      {openId && <AppointmentDialog id={openId} onClose={() => setOpenId(null)} />}
      {booking && <BookingDialog day={view === "day" ? day : undefined} opening={booking === "new" ? undefined : booking} onClose={() => setBooking(null)} />}
    </>
  );
}

type ViewProps = { scope: Scope; onOpen: (id: string) => void };

const useAppointments = (params: object, options: { refetchInterval?: number } = {}) =>
  useQuery({ queryKey: [KEYS.appointments, params], queryFn: ({ signal }) => fetchAppointments(params, signal), ...options });

// Lists people who have arrived, longest wait first.
function QueueView({ today, scope, onOpen }: ViewProps & { today: string }) {
  const { say } = useText();
  const now = useNow();
  const query = useAppointments({ ...scope, from: today, to: today, status: "CHECKED_IN,IN_PROGRESS", pageSize: 200 }, { refetchInterval: 30_000 });
  return (
    <Panel title="Arrived today" flush>
      <QueryView query={query} isEmpty={(data) => !data.items.length} empty={<EmptyState title="Nobody is waiting">Patients appear here after check-in.</EmptyState>}>
        {(data) => (
          <ol className="divide-y divide-line">
            {data.items.toSorted((a, b) => Date.parse(a.checkedInAt ?? a.startsAt) - Date.parse(b.checkedInAt ?? b.startsAt)).map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-4 px-4 py-3 sm:px-5">
                <div><p className="font-semibold">{item.tokenNumber && <span className="me-2 inline-block min-w-8 rounded-control bg-brand-tint px-1.5 text-center text-brand">{item.tokenNumber}</span>}{fullName(item.patient)}</p><p className="text-sm text-ink-soft">{say("Dr.")}{" "}{fullName(item.doctor)}, {item.status === "IN_PROGRESS" ? STATUS_LABELS.IN_PROGRESS.toLowerCase() : `waiting ${Math.max(0, Math.round((now - Date.parse(item.checkedInAt ?? item.startsAt)) / 60_000))} min`}</p></div>
                <Button variant="secondary" size="sm" onClick={() => onOpen(item.id)}>Open</Button>
              </li>
            ))}
          </ol>
        )}
      </QueryView>
    </Panel>
  );
}

// Lists patients who asked for another time through their link.
function AskedView({ scope, onOpen }: ViewProps) {
  const [page, setPage] = useState(1);
  const query = useAppointments({ ...scope, asked: true, page });
  return (
    <Panel title="Wants another time" flush>
      <QueryView query={query} isEmpty={(data) => !data.items.length} empty={<EmptyState title="Nobody asked for another time">Requests from reminder links appear here.</EmptyState>}>
        {(data) => <><AppointmentTable rows={data.items} onOpen={onOpen} showDate /><Pagination data={data} onPage={setPage} /></>}
      </QueryView>
    </Panel>
  );
}

function AllView({ scope, onOpen }: ViewProps) {
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const query = useAppointments({ ...scope, status, page, order: "desc" });
  return (
    <Panel title="All appointments" flush actions={<Select aria-label="Status" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }} options={toOptions(STATUS_LABELS)} placeholder="Any status" className="w-44" />}>
      <QueryView query={query} isEmpty={(data) => !data.items.length} empty={<EmptyState title="No appointments match" />}>
        {(data) => <><AppointmentTable rows={data.items} onOpen={onOpen} showDate /><Pagination data={data} onPage={setPage} /></>}
      </QueryView>
    </Panel>
  );
}
