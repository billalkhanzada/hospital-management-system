"use client";
import { useText } from "@/i18n/use-text";
import { useNow } from "@/hooks/use-now";
import { cn } from "@/utils/cn";
import { clock, fullName, initials, localDay, localMinutes } from "@/utils/format";
import { hourRange, lengthOf } from "../layout";
import { STATUS_LOOK, STATUS_ORDER } from "../look";
import { STATUS_LABELS, type Appointment } from "../types";
import { appointmentName } from "./appointment-card";


type DayRailProps = { appointments: Appointment[]; day: string; onOpen: (id: string) => void };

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
            <div key={doctor.id} className="grid grid-cols-[9rem_1fr] items-center border-t border-line/70">
              <span className="truncate pe-3 text-sm font-medium">{say("Dr.")}{" "}{fullName(doctor)}</span>
              <div className="relative h-13">
                {appointments.filter((item) => item.doctor.id === doctor.id).map((item) => {
                  const start = localMinutes(item.startsAt, item.location.timezone);
                  const length = lengthOf(item);
                  const label = appointmentName(item);
                  return (
                    <button
                      key={item.id} type="button" onClick={() => onOpen(item.id)} aria-label={label}
                      style={{ insetInlineStart: `calc(${place(start)}% + 1px)`, width: `calc(${(length / (to - from)) * 100}% - 2px)` }}
                      className={cn("group absolute inset-y-2 rounded-lg text-xs font-semibold hover:z-20 focus-visible:z-20", STATUS_LOOK[item.status].card)}
                    >
                      <span className="block overflow-hidden" aria-hidden>{initials(item.patient)}</span>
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
        {STATUS_ORDER.filter((status) => status !== "CANCELLED").map((status) => <li key={status} className="flex items-center gap-2"><span className={cn("size-2.5 rounded-full", STATUS_LOOK[status].dot)} aria-hidden />{say(STATUS_LABELS[status])}</li>)}
      </ul>
    </div>
  );
}
