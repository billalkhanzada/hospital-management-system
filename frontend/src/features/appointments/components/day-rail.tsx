"use client";
import { useText } from "@/i18n/use-text";
import { useNow } from "@/hooks/use-now";
import { cn } from "@/utils/cn";
import { clock, formatTime, fullName, localDay, localMinutes } from "@/utils/format";
import { STATUS_LABELS, type Appointment, type AppointmentStatus } from "../types";

const BLOCKS: Record<AppointmentStatus, string> = {
  SCHEDULED: "border-[1.5px] border-brand bg-surface",
  CHECKED_IN: "bg-now",
  IN_PROGRESS: "bg-brand",
  COMPLETED: "bg-past",
  NO_SHOW: "border-[1.5px] border-bad bg-[repeating-linear-gradient(135deg,var(--color-bad)_0_2px,transparent_2px_6px)]",
  CANCELLED: "bg-line",
};
const LEGEND: AppointmentStatus[] = ["COMPLETED", "IN_PROGRESS", "CHECKED_IN", "SCHEDULED", "NO_SHOW"];

type DayRailProps = { appointments: Appointment[]; day: string; onOpen: (id: string) => void };

// Finds the first and last full hour to draw, never less than 9:00 to 17:00.
const hourRange = (appointments: Appointment[]): [number, number] => {
  const starts = appointments.map((item) => localMinutes(item.startsAt, item.location.timezone));
  const ends = appointments.map((item) => localMinutes(item.endsAt, item.location.timezone));
  return [Math.floor(Math.min(540, ...starts) / 60) * 60, Math.ceil(Math.max(1020, ...ends) / 60) * 60];
};

// Draws one row per doctor and one block per appointment across the clinic day.
export function DayRail({ appointments, day, onOpen }: DayRailProps) {
  const { say } = useText();
  const now = useNow();
  const [from, to] = hourRange(appointments);
  const timezone = appointments[0]?.location.timezone ?? "UTC";
  const place = (minutes: number): number => ((minutes - from) / (to - from)) * 100;
  const nowMinutes = localMinutes(new Date(now), timezone);
  const showNow = now > 0 && localDay(new Date(now), timezone) === day && nowMinutes >= from && nowMinutes <= to;
  const doctors = [...new Map(appointments.map((item) => [item.doctor.id, item.doctor])).values()];
  const hours = Array.from({ length: (to - from) / 60 + 1 }, (_, index) => from + index * 60);

  return (
    <div>
      <div className="overflow-x-auto pb-1">
        <div className="relative min-w-[44rem] pt-6">
          {doctors.map((doctor) => (
            <div key={doctor.id} className="grid grid-cols-[9rem_1fr] items-center border-t border-line">
              <span className="truncate pe-3 text-sm font-medium">{say("Dr.")}{" "}{fullName(doctor)}</span>
              <div className="relative h-13">
                {appointments.filter((item) => item.doctor.id === doctor.id).map((item) => {
                  const start = localMinutes(item.startsAt, item.location.timezone);
                  const length = (Date.parse(item.endsAt) - Date.parse(item.startsAt)) / 60_000;
                  const label = `${formatTime(item.startsAt, item.location.timezone)}, ${fullName(item.patient)}, ${STATUS_LABELS[item.status]}`;
                  return (
                    <button
                      key={item.id} type="button" onClick={() => onOpen(item.id)} aria-label={label}
                      style={{ insetInlineStart: `calc(${place(start)}% + 1px)`, width: `calc(${(length / (to - from)) * 100}% - 2px)` }}
                      className={cn("group absolute inset-y-2 rounded-md shadow-key-plain transition-transform hover:z-20 hover:-translate-y-0.5 focus-visible:z-20", BLOCKS[item.status])}
                    >
                      <span className={cn("pointer-events-none absolute bottom-full mb-1 hidden rounded bg-tip px-2 py-1 text-start text-xs whitespace-nowrap text-white group-hover:block group-focus-visible:block", place(start) > 60 ? "end-0" : "start-0")}>{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
          <div className="pointer-events-none absolute inset-y-0 end-0 start-36" aria-hidden>
            {hours.map((minutes) => (
              <span key={minutes} style={{ insetInlineStart: `${place(minutes)}%` }} className="absolute inset-y-0 border-s border-line/70 pt-0.5 ps-1 text-[0.6875rem] leading-none text-ink-faint">{minutes < to && clock(minutes).replace(":00", "")}</span>
            ))}
            {showNow && <span style={{ insetInlineStart: `${place(nowMinutes)}%` }} className="absolute top-4 bottom-0 z-10 w-0.5 bg-now"><span className="absolute -top-1 -start-[3px] size-2 rounded-full bg-now" /></span>}
          </div>
        </div>
      </div>
      <ul aria-label="Legend" className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-[0.8125rem] text-ink-soft">
        {LEGEND.map((status) => <li key={status} className="flex items-center gap-2"><span className={cn("h-3 w-4 rounded-[3px]", BLOCKS[status])} aria-hidden />{say(STATUS_LABELS[status])}</li>)}
      </ul>
    </div>
  );
}
