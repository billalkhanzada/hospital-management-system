"use client";
import { useText } from "@/i18n/use-text";
import { cn } from "@/utils/cn";
import { addDays, formatWeekday, localDay } from "@/utils/format";
import type { Appointment } from "../types";
import { AppointmentList } from "./appointment-card";

const MOST = 12;
type WeekCalendarProps = { appointments: Appointment[]; weekStart: string; today: string; showDoctor: boolean; onOpen: (id: string) => void; onPickDay: (day: string) => void };

// Seven days side by side, each with its appointments in order of time. On a phone the days follow each other.
export function WeekCalendar({ appointments, weekStart, today, showDoctor, onOpen, onPickDay }: WeekCalendarProps) {
  const { say } = useText();
  return (
    <div className="overflow-x-auto">
      <div className="grid divide-line max-md:divide-y md:min-w-[48rem] md:grid-cols-7 md:divide-x rtl:md:divide-x-reverse">
        {Array.from({ length: 7 }, (_, index) => addDays(weekStart, index)).map((day) => {
          const items = appointments.filter((item) => localDay(item.startsAt, item.location.timezone) === day).toSorted((a, b) => a.startsAt.localeCompare(b.startsAt));
          const [weekday, ...date] = formatWeekday(day).split(" ");
          return (
            <section key={day} className="min-w-0 p-2 md:min-h-96">
              <button type="button" onClick={() => onPickDay(day)} aria-label={formatWeekday(day)} className="mb-2 flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-start hover:bg-ink/5">
                <span><span className="block text-xs text-ink-soft">{weekday?.replace(",", "")}</span><span className={cn("block text-sm font-bold whitespace-nowrap", day === today && "text-brand")}>{day === today ? say("Today") : date.join(" ")}</span></span>
                {items.length > 0 && <span className="text-xs text-ink-faint tabular-nums">{items.length}</span>}
              </button>
              <AppointmentList items={items.slice(0, MOST)} showDoctor={showDoctor} onOpen={onOpen} />
              {items.length > MOST && <button type="button" onClick={() => onPickDay(day)} className="mt-1.5 w-full rounded-lg py-1.5 text-xs font-semibold text-brand hover:bg-brand-tint">{items.length - MOST} {say("more")}</button>}
              {!items.length && <p className="px-2 text-xs text-ink-faint">{say("Nothing booked")}</p>}
            </section>
          );
        })}
      </div>
    </div>
  );
}
