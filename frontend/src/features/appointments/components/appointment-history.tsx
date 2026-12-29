"use client";
import { useQuery } from "@tanstack/react-query";
import { QueryView } from "@/components/ui/states";
import { KEYS } from "@/constants/query-keys";
import { useText } from "@/i18n/use-text";
import { formatDateTime, fullName, humanize } from "@/utils/format";
import { fetchHistory } from "../service";

const LABELS: Record<string, string> = { "appointment.created": "Booked", "appointment.updated": "Details changed", "appointment.rescheduled": "Moved", "appointment.cancelled": "Cancelled", "appointment.called": "Called" };

// Shows who changed the booking and when.
export function AppointmentHistory({ id, timezone }: { id: string; timezone: string }) {
  const { say } = useText();
  const query = useQuery({ queryKey: [KEYS.appointments, "history", id], queryFn: () => fetchHistory(id) });
  return (
    <details className="mt-5 border-t border-line pt-4">
      <summary className="cursor-pointer font-semibold">{say("History")}</summary>
      <QueryView query={query}>
        {(rows) => (
          <ul className="mt-3 space-y-2 text-sm">
            {rows.map((row) => <li key={row.id}><span className="font-semibold">{say(LABELS[row.action] ?? humanize(String(row.detail?.status ?? row.action.replace("appointment.", ""))))}</span> <span className="text-ink-soft">{formatDateTime(row.createdAt, timezone)}, {row.user ? fullName(row.user) : say("Online or automatic")}</span></li>)}
          </ul>
        )}
      </QueryView>
    </details>
  );
}
