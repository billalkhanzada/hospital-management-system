import type { AppointmentStatus } from "./types";

// The soft color of an appointment and its small sign. The word for the status always stands near it.
export const STATUS_LOOK: Record<AppointmentStatus, { card: string; dot: string }> = {
  SCHEDULED: { card: "bg-brand-tint text-ink", dot: "bg-brand" },
  CHECKED_IN: { card: "bg-warn-tint text-ink", dot: "bg-now" },
  IN_PROGRESS: { card: "bg-surface text-ink ring-[1.5px] ring-brand ring-inset", dot: "bg-surface ring-[2.5px] ring-brand ring-inset" },
  COMPLETED: { card: "bg-good-tint text-ink-soft", dot: "bg-good" },
  NO_SHOW: { card: "bg-bad-tint text-ink-soft", dot: "bg-bad" },
  CANCELLED: { card: "bg-ink/5 text-ink-soft line-through", dot: "bg-line-strong" },
};
export const STATUS_ORDER: AppointmentStatus[] = ["SCHEDULED", "CHECKED_IN", "IN_PROGRESS", "COMPLETED", "NO_SHOW", "CANCELLED"];
