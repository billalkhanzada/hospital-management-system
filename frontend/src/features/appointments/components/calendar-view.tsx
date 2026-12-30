"use client";
import { useQuery } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { controlClass } from "@/components/ui/control";
import { ChevronLeft, ChevronRight } from "@/components/ui/icons";
import { Panel } from "@/components/ui/panel";
import { EmptyState, QueryView } from "@/components/ui/states";
import { KEYS } from "@/constants/query-keys";
import { useText } from "@/i18n/use-text";
import { cn } from "@/utils/cn";
import { addDays, formatLongDay, formatWeekday, startOfWeek } from "@/utils/format";
import { fetchAppointments } from "../service";
import type { AppointmentStatus } from "../types";
import { AppointmentList } from "./appointment-card";
import { DayCalendar, type Opening } from "./day-calendar";
import { MiniMonth } from "./mini-month";
import { StatusFilter } from "./status-filter";
import { WeekCalendar } from "./week-calendar";

export type Scope = { locationId: string | null; doctorId: string; roomId: string };
type CalendarViewProps = { view: "day" | "week"; day: string; today: string; scope: Scope; filters: ReactNode; onDay: (day: string) => void; onPickDay: (day: string) => void; onOpen: (id: string) => void; onBook?: (opening?: Opening) => void };

// The day or the week, with the small month and the statuses beside it.
export function CalendarView({ view, day, today, scope, filters, onDay, onPickDay, onOpen, onBook }: CalendarViewProps) {
  const { say } = useText();
  const [hidden, setHidden] = useState<AppointmentStatus[]>(["CANCELLED"]);
  const isWeek = view === "week";
  const from = isWeek ? startOfWeek(day) : day;
  const to = isWeek ? addDays(from, 6) : day;
  const params = { ...scope, from, to, pageSize: 500 };
  const query = useQuery({ queryKey: [KEYS.appointments, params], queryFn: ({ signal }) => fetchAppointments(params, signal) });
  const step = isWeek ? 7 : 1;
  const items = query.data?.items ?? [];
  return (
    <>
      <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="flex items-center gap-1">
          <Button variant="secondary" disabled={day === today} onClick={() => onDay(today)}>Today</Button>
          <Button variant="quiet" size="icon" aria-label={isWeek ? "Previous week" : "Previous day"} onClick={() => onDay(addDays(day, -step))}><ChevronLeft className="size-4 rtl:-scale-x-100" aria-hidden /></Button>
          <Button variant="quiet" size="icon" aria-label={isWeek ? "Next week" : "Next day"} onClick={() => onDay(addDays(day, step))}><ChevronRight className="size-4 rtl:-scale-x-100" aria-hidden /></Button>
          <input type="date" aria-label={say("Date")} value={day} onChange={(event) => { if (event.target.value) onDay(event.target.value); }} className={cn(controlClass, "h-10 w-38 xl:hidden")} />
        </div>
        <h2 aria-live="polite" className="grow text-xl font-bold tracking-tight">{isWeek ? <>{formatWeekday(from)} {say("to")} {formatWeekday(to)}</> : formatLongDay(day)}</h2>
        {filters}
      </div>
      <div className="grid items-start gap-5 xl:grid-cols-[14.5rem_minmax(0,1fr)] xl:gap-7">
        <aside aria-label={say("Calendar")} className="space-y-6">
          <div className="hidden xl:block"><MiniMonth key={day.slice(0, 7)} day={day} today={today} isWeek={isWeek} onPick={onDay} /></div>
          <StatusFilter items={items} hidden={hidden} onChange={setHidden} />
        </aside>
        <Panel flush className="min-w-0">
          <QueryView query={query}>
            {(data) => {
              const shown = data.items.filter((item) => !hidden.includes(item.status));
              if (!isWeek && !data.items.length) return <EmptyState title="No appointments on this day" action={onBook && <Button variant="secondary" onClick={() => onBook()}>Book appointment</Button>}>Choose another date, or book the first one.</EmptyState>;
              return (
                <>
                  {data.total > data.items.length && <p className="rounded-t-panel bg-warn-tint px-5 py-2 text-sm text-warn">{say("Showing the first")}{" "}{data.items.length}{" "}{say("of")}{" "}{data.total}{say(". Choose a location or doctor to see the rest.")}</p>}
                  {isWeek ? <WeekCalendar appointments={shown} weekStart={from} today={today} showDoctor={!scope.doctorId} onOpen={onOpen} onPickDay={onPickDay} /> : (
                    <>
                      <div className="max-md:hidden"><DayCalendar key={day} day={day} all={data.items} shown={shown} onOpen={onOpen} onBook={onBook} /></div>
                      <div className="p-2 md:hidden"><AppointmentList items={shown.toSorted((a, b) => a.startsAt.localeCompare(b.startsAt))} showDoctor={!scope.doctorId} isWide onOpen={onOpen} /></div>
                    </>
                  )}
                </>
              );
            }}
          </QueryView>
        </Panel>
      </div>
    </>
  );
}
