"use client";
import { useText } from "@/i18n/use-text";
import { cn } from "@/utils/cn";
import { STATUS_LOOK, STATUS_ORDER } from "../look";
import { STATUS_LABELS, type Appointment, type AppointmentStatus } from "../types";

type StatusFilterProps = { items: Appointment[]; hidden: AppointmentStatus[]; onChange: (hidden: AppointmentStatus[]) => void };

// Explains the colors, counts each status and hides the ones a person does not want to see.
export function StatusFilter({ items, hidden, onChange }: StatusFilterProps) {
  const { say } = useText();
  return (
    <div role="group" aria-label={say("Status")} className="flex flex-wrap gap-x-1 gap-y-0.5 xl:flex-col">
      {STATUS_ORDER.map((status) => {
        const isShown = !hidden.includes(status);
        return (
          <button
            key={status} type="button" aria-pressed={isShown} onClick={() => onChange(isShown ? [...hidden, status] : hidden.filter((item) => item !== status))}
            className={cn("flex h-8 items-center gap-2.5 rounded-control px-2 text-sm hover:bg-ink/5 pointer-coarse:h-10", !isShown && "text-ink-faint")}
          >
            <span className={cn("size-2.5 rounded-full", STATUS_LOOK[status].dot, !isShown && "opacity-35")} aria-hidden />
            <span>{say(STATUS_LABELS[status])}</span>
            <span className="text-ink-faint tabular-nums xl:ms-auto">{items.filter((item) => item.status === status).length}</span>
          </button>
        );
      })}
    </div>
  );
}
