"use client";
import { useText } from "@/i18n/use-text";
import { cn } from "@/utils/cn";
import { formatTime, fullName } from "@/utils/format";
import { STATUS_LOOK } from "../look";
import { STATUS_LABELS, typeLabel, type Appointment } from "../types";

export const appointmentName = (item: Appointment): string => `${formatTime(item.startsAt, item.location.timezone)}, ${fullName(item.patient)}, ${STATUS_LABELS[item.status]}`;

type AppointmentListProps = { items: Appointment[]; showDoctor: boolean; isWide?: boolean; onOpen: (id: string) => void };

// Appointments in order of time. The wide form also writes out the type and the status.
export function AppointmentList({ items, showDoctor, isWide, onOpen }: AppointmentListProps) {
  const { say } = useText();
  return (
    <ul className="space-y-1.5">
      {items.map((item) => (
        <li key={item.id}>
          <button type="button" onClick={() => onOpen(item.id)} aria-label={appointmentName(item)} className={cn("w-full rounded-lg px-2.5 py-2 text-start text-[0.8125rem] leading-snug transition-[filter] hover:brightness-97", isWide && "flex items-baseline gap-3", STATUS_LOOK[item.status].card)}>
            <span className={cn("block", isWide ? "w-19 shrink-0 whitespace-nowrap text-sm font-semibold" : "text-xs text-ink-soft")}>{formatTime(item.startsAt, item.location.timezone)}</span>
            <span className="block min-w-0 grow">
              <span className="block truncate font-semibold">{fullName(item.patient)}</span>
              {showDoctor && <span className="block truncate text-xs text-ink-soft">{say("Dr.")} {fullName(item.doctor)}</span>}
              {isWide && <span className="block truncate text-xs text-ink-soft">{say(typeLabel(item))}</span>}
            </span>
            {isWide && <span className="shrink-0 text-xs font-semibold">{say(STATUS_LABELS[item.status])}</span>}
          </button>
        </li>
      ))}
    </ul>
  );
}
