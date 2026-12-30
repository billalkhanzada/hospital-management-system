"use client";
import { useText } from "@/i18n/use-text";
import { useQuery } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { ButtonLink } from "@/components/ui/button";
import { CountUp } from "@/components/ui/motion";
import { PageHeader, Panel } from "@/components/ui/panel";
import { EmptyState, QueryView, Skeleton } from "@/components/ui/states";
import { KEYS } from "@/constants/query-keys";
import { DayRail } from "@/features/appointments/components/day-rail";
import type { Appointment } from "@/features/appointments/types";
import { useActiveLocation, useCurrentUser } from "@/features/auth/hooks";
import { ReportTable } from "@/features/reports/components/report-table";
import { cn } from "@/utils/cn";
import { formatLongDay, formatMoney, formatNumber, formatTime, formatWeekday, fullName, localDay } from "@/utils/format";
import { fetchDashboard, type Dashboard } from "../service";
import { SetupSteps } from "./setup-steps";

const AppointmentDialog = dynamic(() => import("@/features/appointments/components/appointment-dialog").then((module) => module.AppointmentDialog));

export function DashboardScreen() {
  const { say } = useText();
  const user = useCurrentUser();
  const { locationId, location } = useActiveLocation();
  const [openId, setOpenId] = useState<string | null>(null);
  const query = useQuery({ queryKey: [KEYS.dashboard, locationId], queryFn: () => fetchDashboard(locationId), refetchInterval: 60_000 });
  return (
    <>
      <PageHeader title={`Hello, ${user.firstName}`} description={query.data && `${formatLongDay(query.data.date)}, ${location?.name ?? "all my locations"}`} />
      <SetupSteps />
      <QueryView query={query} skeleton={<div role="status" aria-label="Loading" className="space-y-5"><Skeleton className="h-24" /><Skeleton className="h-72" /><Skeleton className="h-56" /></div>}>
        {(data) => (
          <div className="space-y-5">
            <Figures data={data} currency={user.organization.currency} />
            {data.appointments && (
              <Panel title={data.ownCalendar ? "My day" : "The day by doctor"} actions={<Link href="/appointments" className="text-sm font-semibold text-brand hover:underline">{say("Open calendar")}</Link>}>
                {data.appointments.day.length ? <DayRail appointments={data.appointments.day} day={data.date} onOpen={setOpenId} /> : <EmptyState title="No appointments today" action={<ButtonLink href="/appointments" variant="secondary">Open calendar</ButtonLink>} />}
              </Panel>
            )}
            <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
              {data.appointments && <Upcoming items={data.appointments.upcoming} onOpen={setOpenId} />}
              {data.locations && <Panel title="Locations this month" flush><ReportTable report={data.locations} measure="total" caption="Location performance this month" currency={user.organization.currency} /></Panel>}
            </div>
          </div>
        )}
      </QueryView>
      {openId && <AppointmentDialog id={openId} onClose={() => setOpenId(null)} />}
    </>
  );
}

type FigureProps = { label: string; value: ReactNode; note?: string };

function Figure({ label, value, note }: FigureProps) {
  const { say } = useText();
  return (
    <div>
      <dt className="text-sm text-ink-soft">{say(label)}</dt>
      <dd className="mt-1 text-[1.375rem] leading-tight font-bold tracking-tight">{value}{note && <span className="mt-1 block text-[0.8125rem] leading-snug font-normal tracking-normal text-ink-faint">{say(note)}</span>}</dd>
    </div>
  );
}

// The number people look for first, with how much of the day is done.
function LeadFigure({ label, value, note, counts }: FigureProps & { counts: { completed: number; total: number } }) {
  const { say } = useText();
  const share = counts.total ? (counts.completed / counts.total) * 100 : 0;
  return (
    <div className="flex flex-col rounded-panel bg-brand-tint p-5 sm:p-6">
      <dt className="text-sm font-semibold">{say(label)}</dt>
      <dd className="mt-1 flex grow flex-col">
        <span className="text-6xl leading-none font-bold tracking-[-0.04em] text-brand">{value}</span>
        <span className="mt-auto block pt-6">
          <span className="block h-1.5 overflow-hidden rounded-full bg-brand/15" aria-hidden><span style={{ width: `${share}%` }} className="block h-full rounded-full bg-brand transition-[width] duration-500" /></span>
          <span className="mt-2 block text-sm text-ink-soft">{say(note ?? "")}</span>
        </span>
      </dd>
    </div>
  );
}

// Shows only the numbers the API returned for this role.
function Figures({ data, currency }: { data: Dashboard; currency: string }) {
  const { appointments, finance } = data;
  const counts = appointments?.counts;
  return (
    <dl className={cn("grid gap-5", counts && "lg:grid-cols-[minmax(0,1fr)_minmax(0,2.6fr)]")}>
      {counts && <LeadFigure label="Appointments today" value={<CountUp value={counts.total} />} note={`${counts.completed} completed, ${counts.noShow} no-shows`} counts={counts} />}
      <div className="rounded-panel bg-surface p-5 shadow-panel sm:p-6">
        <div className="grid h-full grid-cols-2 content-between gap-x-5 gap-y-6 sm:grid-cols-[repeat(auto-fill,minmax(11rem,1fr))]">
          {counts && <Figure label="Completed" value={<CountUp value={counts.completed} />} />}
          {counts && <Figure label="Pending" value={<CountUp value={counts.pending} />} />}
          {counts && <Figure label="Cancelled" value={<CountUp value={counts.cancelled} />} />}
          {data.visitsToday !== null && <Figure label="Visits today" value={<CountUp value={data.visitsToday} />} />}
          {data.patients !== null && <Figure label="Patients" value={<CountUp value={data.patients} />} />}
          {data.activeDoctors !== null && <Figure label="Active doctors" value={<CountUp value={data.activeDoctors} />} />}
          {finance && <Figure label="Received today" value={formatMoney(finance.receivedToday, currency)} />}
          {finance && <Figure label="Received this month" value={formatMoney(finance.receivedMonth, currency)} />}
          {finance && <Figure label="Pending payments" value={formatMoney(finance.outstanding, currency)} note={`${formatNumber(finance.unpaidInvoices)} open invoices`} />}
        </div>
      </div>
    </dl>
  );
}

function Upcoming({ items, onOpen }: { items: Appointment[]; onOpen: (id: string) => void }) {
  const { say } = useText();
  return (
    <Panel title="Next appointments" flush>
      {items.length ? (
        <ul className="divide-y divide-line">
          {items.map((item) => (
            <li key={item.id}>
              <button type="button" onClick={() => onOpen(item.id)} className="flex w-full items-center justify-between gap-4 px-4 py-3 text-start hover:bg-canvas focus-visible:-outline-offset-2 sm:px-5">
                <span className="min-w-0"><span className="block truncate font-semibold">{fullName(item.patient)}</span><span className="block truncate text-sm text-ink-soft">{say("Dr.")}{" "}{fullName(item.doctor)}</span></span>
                <span className="shrink-0 text-end text-sm"><span className="block font-semibold">{formatTime(item.startsAt, item.location.timezone)}</span><span className="block text-ink-soft">{formatWeekday(localDay(item.startsAt, item.location.timezone))}</span></span>
              </button>
            </li>
          ))}
        </ul>
      ) : <EmptyState title="Nothing booked ahead" />}
    </Panel>
  );
}
