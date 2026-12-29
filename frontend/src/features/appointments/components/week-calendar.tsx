"use client";
import { cn } from "@/utils/cn";
import { addDays, clock, formatTime, formatWeekday, fullName, localDay, localMinutes } from "@/utils/format";
import { STATUS_LABELS, type Appointment, type AppointmentStatus } from "../types";

const HOUR_HEIGHT = 56;
const COLORS: Record<AppointmentStatus, string> = {
  SCHEDULED: "border-brand bg-brand-tint", CHECKED_IN: "border-now bg-warn-tint", IN_PROGRESS: "border-brand bg-brand text-on-brand", COMPLETED: "border-[#8fb9c9] bg-canvas text-ink-soft", NO_SHOW: "border-bad bg-bad-tint", CANCELLED: "border-line-strong bg-canvas line-through",
};

type Placed = { item: Appointment; start: number; end: number; lane: number; lanes: number };

// Puts overlapping appointments side by side.
const placeInLanes = (items: Appointment[]): Placed[] => {
  const sorted = items
    .map((item) => ({ item, start: localMinutes(item.startsAt, item.location.timezone), end: localMinutes(item.startsAt, item.location.timezone) + (Date.parse(item.endsAt) - Date.parse(item.startsAt)) / 60_000 }))
    .sort((a, b) => a.start - b.start);
  const placed: Placed[] = [];
  let group: Placed[] = [];
  let groupEnd = 0;
  const closeGroup = (): void => { const lanes = Math.max(0, ...group.map((entry) => entry.lane)) + 1; group.forEach((entry) => { entry.lanes = lanes; }); };
  for (const entry of sorted) {
    if (entry.start >= groupEnd) { closeGroup(); group = []; }
    let lane = 0;
    while (group.some((other) => other.lane === lane && other.end > entry.start)) lane += 1;
    const next = { ...entry, lane, lanes: 1 };
    group.push(next);
    placed.push(next);
    groupEnd = Math.max(groupEnd, entry.end);
  }
  closeGroup();
  return placed;
};

type WeekCalendarProps = { appointments: Appointment[]; weekStart: string; today: string; onOpen: (id: string) => void; onPickDay: (day: string) => void };

export function WeekCalendar({ appointments, weekStart, today, onOpen, onPickDay }: WeekCalendarProps) {
  const days = Array.from({ length: 7 }, (_, index) => addDays(weekStart, index));
  const from = Math.floor(Math.min(540, ...appointments.map((item) => localMinutes(item.startsAt, item.location.timezone))) / 60);
  const to = Math.ceil(Math.max(1080, ...appointments.map((item) => localMinutes(item.startsAt, item.location.timezone) + 60)) / 60);
  const hours = Array.from({ length: to - from }, (_, index) => from + index);
  return (
    <div className="max-h-[70dvh] overflow-auto">
      <div className="grid min-w-[60rem] grid-cols-[4rem_repeat(7,minmax(0,1fr))]">
        <div className="sticky top-0 z-10 border-b border-line bg-surface" />
        {days.map((day) => (
          <button key={day} type="button" onClick={() => onPickDay(day)} className={cn("sticky top-0 z-10 border-b border-s border-line bg-surface py-2.5 text-sm font-semibold hover:bg-canvas", day === today && "text-brand shadow-[inset_0_-2px_0_var(--color-now)]")}>{formatWeekday(day)}</button>
        ))}
        <div>{hours.map((hour) => <div key={hour} style={{ height: HOUR_HEIGHT }} className="pt-1 pe-2 text-end text-xs text-ink-faint">{clock(hour * 60).replace(":00", "")}</div>)}</div>
        {days.map((day) => (
          <div key={day} className="relative border-s border-line">
            {hours.map((hour) => <div key={hour} style={{ height: HOUR_HEIGHT }} className="border-b border-line/70" />)}
            {placeInLanes(appointments.filter((item) => localDay(item.startsAt, item.location.timezone) === day)).map(({ item, start, end, lane, lanes }) => (
              <button
                key={item.id} type="button" onClick={() => onOpen(item.id)}
                aria-label={`${formatWeekday(day)} ${formatTime(item.startsAt, item.location.timezone)}, ${fullName(item.patient)} with Dr. ${fullName(item.doctor)}, ${STATUS_LABELS[item.status]}`}
                style={{ top: ((start - from * 60) / 60) * HOUR_HEIGHT + 1, height: Math.max(20, ((end - start) / 60) * HOUR_HEIGHT - 2), insetInlineStart: `calc(${(lane / lanes) * 100}% + 1px)`, width: `calc(${100 / lanes}% - 3px)` }}
                className={cn("absolute truncate rounded border-s-3 px-1.5 py-0.5 text-start text-xs leading-tight font-medium hover:brightness-95 focus-visible:z-10", COLORS[item.status])}
              >{fullName(item.patient)}</button>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
