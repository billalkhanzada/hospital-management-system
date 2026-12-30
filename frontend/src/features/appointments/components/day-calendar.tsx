"use client";
import { useEffect, useRef, useState } from "react";
import { SPECIALTY_LABELS } from "@/constants/labels";
import { useNow } from "@/hooks/use-now";
import { useText } from "@/i18n/use-text";
import { cn } from "@/utils/cn";
import { clock, formatTime, fullName, localDay, localMinutes } from "@/utils/format";
import { hourRange, placeInLanes, type Placed } from "../layout";
import { STATUS_LOOK } from "../look";
import { typeLabel, type Appointment } from "../types";
import { appointmentName } from "./appointment-card";

const HOUR_HEIGHT = 92;
const STEP = 30;
const toPixels = (minutes: number): number => (minutes / 60) * HOUR_HEIGHT;

export type Opening = { day: string; minutes: number; doctorId: string; locationId: string };
type DayCalendarProps = { day: string; all: Appointment[]; shown: Appointment[]; onOpen: (id: string) => void; onBook?: (opening: Opening) => void };

// One column per doctor with the hours of the day from top to bottom.
export function DayCalendar({ day, all, shown, onOpen, onBook }: DayCalendarProps) {
  const { say } = useText();
  const now = useNow();
  const area = useRef<HTMLDivElement>(null);
  const [from, to] = hourRange(all);
  const timezone = all[0]?.location.timezone ?? "UTC";
  const today = localDay(new Date(now), timezone);
  const nowMinutes = localMinutes(new Date(now), timezone);
  const isNowShown = now > 0 && today === day && nowMinutes >= from && nowMinutes <= to;
  const earliest = today > day ? Infinity : today === day ? nowMinutes : 0;
  const doctors = [...new Map(all.map((item) => [item.doctor.id, item])).values()].sort((a, b) => fullName(a.doctor).localeCompare(fullName(b.doctor)));
  const hours = Array.from({ length: (to - from) / 60 }, (_, index) => from + index * 60);
  const focus = isNowShown ? nowMinutes : Math.min(...all.map((item) => localMinutes(item.startsAt, item.location.timezone)));

  // Starts at the current time, or at the first appointment of another day. Later refreshes leave the scroll position alone.
  const firstFocus = useRef(focus);
  useEffect(() => { area.current?.scrollTo({ top: toPixels(firstFocus.current - from) - 60 }); }, [from]);

  return (
    <div ref={area} className="isolate max-h-[max(28rem,calc(100dvh-15rem))] overflow-auto overscroll-x-contain rounded-panel">
      <div className="grid" style={{ gridTemplateColumns: `4rem repeat(${doctors.length}, minmax(10.5rem, 1fr))` }}>
        <div className="sticky start-0 top-0 z-30 border-b border-line bg-surface" />
        {doctors.map(({ doctor }) => (
          <div key={doctor.id} className="sticky top-0 z-20 border-b border-line bg-surface px-3 py-3">
            <p className="truncate text-sm font-semibold">{say("Dr.")} {fullName(doctor)}</p>
            <p className="truncate text-xs text-ink-faint">{say(SPECIALTY_LABELS[doctor.specialty])}</p>
          </div>
        ))}
        <div className="sticky start-0 z-20 bg-surface" aria-hidden>
          {hours.map((minutes, index) => <div key={minutes} style={{ height: HOUR_HEIGHT }} className="relative"><span className={cn("absolute end-3 text-xs whitespace-nowrap text-ink-faint", index ? "-top-2" : "top-1")}>{clock(minutes).replace(":00", "")}</span></div>)}
          {isNowShown && <span style={{ top: toPixels(nowMinutes - from) }} className="absolute end-1 -translate-y-1/2 rounded-full bg-now px-1.5 py-0.5 text-[0.6875rem] font-bold whitespace-nowrap text-on-now">{clock(nowMinutes).replace(/ [ap]m/, "")}</span>}
        </div>
        {doctors.map(({ doctor, location }) => (
          <DoctorColumn
            key={doctor.id} from={from} hours={hours} earliest={earliest} placed={placeInLanes(shown.filter((item) => item.doctor.id === doctor.id))} nowLine={isNowShown ? nowMinutes : null} onOpen={onOpen}
            onBook={onBook && ((minutes) => onBook({ day, minutes, doctorId: doctor.id, locationId: location.id }))}
          />
        ))}
      </div>
    </div>
  );
}

type ColumnProps = { from: number; hours: number[]; earliest: number; placed: Placed[]; nowLine: number | null; onOpen: (id: string) => void; onBook?: (minutes: number) => void };

function DoctorColumn({ from, hours, earliest, placed, nowLine, onOpen, onBook }: ColumnProps) {
  const { say } = useText();
  const [hovered, setHovered] = useState<number | null>(null);
  const canBook = onBook && hovered !== null && hovered + STEP > earliest;
  return (
    <div className="relative border-s border-line">
      {/* A shortcut for the mouse. The "Book appointment" button does the same for everyone. */}
      <div
        aria-hidden className={cn("absolute inset-0", canBook && "cursor-pointer")} onPointerLeave={() => setHovered(null)} onClick={() => { if (canBook) onBook(hovered); }}
        onPointerMove={(event) => { const place = event.clientY - event.currentTarget.getBoundingClientRect().top; setHovered(from + Math.floor(((place / HOUR_HEIGHT) * 60) / STEP) * STEP); }}
      />
      <div className="pointer-events-none" aria-hidden>{hours.map((minutes) => <div key={minutes} style={{ height: HOUR_HEIGHT }} className="border-b border-line/80"><div className="h-1/2 border-b border-dashed border-line/60" /></div>)}</div>
      {canBook && <span aria-hidden style={{ top: toPixels(hovered - from) + 2, height: toPixels(STEP) - 4 }} className="pointer-events-none absolute inset-x-1 grid place-items-center rounded-lg border border-dashed border-brand/50 text-xs font-semibold text-brand">{say("Book")} {clock(hovered)}</span>}
      {placed.map(({ item, start, end, lane, lanes }) => {
        const height = Math.max(24, toPixels(end - start) - 3);
        return (
          <button
            key={item.id} type="button" onClick={() => onOpen(item.id)} aria-label={appointmentName(item)} title={appointmentName(item)}
            style={{ top: toPixels(start - from) + 1.5, height, insetInlineStart: `calc(${(lane / lanes) * 100}% + 4px)`, width: `calc(${100 / lanes}% - 8px)` }}
            className={cn("absolute overflow-hidden rounded-lg px-2.5 text-start text-[0.8125rem] leading-snug transition-[filter] hover:brightness-97 focus-visible:z-10", height > 36 ? "py-0.75" : "truncate", STATUS_LOOK[item.status].card)}
          >
            <span className="block max-w-full truncate font-semibold">{fullName(item.patient)}</span>
            {height > 36 && <span className="block max-w-full truncate text-xs text-ink-soft">{formatTime(item.startsAt, item.location.timezone)}, {say(typeLabel(item))}</span>}
          </button>
        );
      })}
      {nowLine !== null && <span aria-hidden style={{ top: toPixels(nowLine - from) }} className="pointer-events-none absolute inset-x-0 border-t-2 border-now" />}
    </div>
  );
}
