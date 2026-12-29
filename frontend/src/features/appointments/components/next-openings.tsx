"use client";
import { useQuery } from "@tanstack/react-query";
import { ErrorState, Skeleton } from "@/components/ui/states";
import { KEYS } from "@/constants/query-keys";
import { fetchOpenings, type Openings } from "@/features/visit-types/service";
import { useText } from "@/i18n/use-text";
import { formatDateTime, fullName } from "@/utils/format";

type Opening = Openings["openings"][number];

// Lists the soonest free times across all locations, so staff can offer the first one.
export function NextOpenings({ onPick, ...params }: { visitTypeId: string; doctorId: string; from: string; onPick: (opening: Opening) => void }) {
  const { say } = useText();
  const query = useQuery({ queryKey: [KEYS.appointments, "openings", params], queryFn: ({ signal }) => fetchOpenings(params, signal), staleTime: 0, placeholderData: undefined });
  if (query.isPending) return <div role="status" aria-label={say("Loading times")}><Skeleton className="h-24" /></div>;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  if (!query.data.openings.length) return <p className="rounded-control bg-canvas px-3 py-2.5 text-sm text-ink-soft">{say("No free times in the next six weeks.")}</p>;
  return (
    <ul aria-label={say("Next free times")} className="max-h-56 divide-y divide-line overflow-y-auto rounded-control border border-line">
      {query.data.openings.map((opening) => (
        <li key={`${opening.doctor.id}-${opening.location.id}-${opening.startsAt}`}>
          <button type="button" onClick={() => onPick(opening)} className="w-full px-3 py-2.5 text-start text-sm hover:bg-canvas focus-visible:-outline-offset-2">
            <span className="block font-semibold">{formatDateTime(opening.startsAt, opening.location.timezone)}</span><span className="text-ink-soft">{say("Dr.")} {fullName(opening.doctor)}, {opening.location.name}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
