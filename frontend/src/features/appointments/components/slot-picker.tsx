"use client";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { useField } from "formik";
import { FieldMessage } from "@/components/forms/fields";
import { ErrorState, Skeleton } from "@/components/ui/states";
import { KEYS } from "@/constants/query-keys";
import { fetchAvailability } from "@/features/doctors/service";
import { useText } from "@/i18n/use-text";
import { cn } from "@/utils/cn";
import { formatTime } from "@/utils/format";

type SlotPickerProps = { doctorId: string; locationId: string; date: string; duration: string; visitTypeId?: string; appointmentId?: string };

// Shows the free times the server reports for a doctor and day.
export function SlotPicker({ doctorId, locationId, date, duration, visitTypeId, appointmentId }: SlotPickerProps) {
  const isReady = Boolean(doctorId && locationId && /^\d{4}-\d{2}-\d{2}$/.test(date));
  const params = { locationId, date, duration, visitTypeId, appointmentId };
  const query = useQuery({
    queryKey: [KEYS.appointments, "slots", doctorId, params], queryFn: ({ signal }) => fetchAvailability(doctorId, params, signal),
    enabled: isReady, placeholderData: undefined, staleTime: 0,
  });
  return <SlotChoices query={query} isReady={isReady} />;
}

type FreeTimes = { slots: string[]; timezone: string; isWorkingDay: boolean };

// The buttons for free times, used by staff and by patients who book online.
export function SlotChoices({ query, isReady }: { query: UseQueryResult<FreeTimes>; isReady: boolean }) {
  const { say } = useText();
  const [field, meta, helpers] = useField<string>("startsAt");
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-semibold">{say("Time")} <span className="text-bad" aria-hidden>*</span></legend>
      {!isReady && <p className="text-sm text-ink-faint">{say("Choose a doctor and date to see free times.")}</p>}
      {isReady && query.isPending && <div role="status" aria-label={say("Loading times")}><Skeleton className="h-20" /></div>}
      {isReady && query.isError && <ErrorState error={query.error} onRetry={() => void query.refetch()} />}
      {isReady && query.data && !query.data.slots.length && <p className="rounded-control bg-canvas px-3 py-2.5 text-sm text-ink-soft">{say(query.data.isWorkingDay ? "No free times left on this day." : "The doctor does not work here on this day.")} {say("Try another date.")}</p>}
      {isReady && query.data && query.data.slots.length > 0 && (
        <div className="grid max-h-48 grid-cols-[repeat(auto-fill,minmax(5.75rem,1fr))] gap-2 overflow-y-auto p-0.5">
          {query.data.slots.map((slot) => (
            <label key={slot} className={cn("grid h-9 cursor-pointer place-items-center rounded-control border text-sm font-medium has-focus-visible:outline-2 has-focus-visible:outline-offset-1 has-focus-visible:outline-brand pointer-coarse:h-11", field.value === slot ? "border-brand bg-brand text-on-brand" : "border-line-strong/60 hover:bg-canvas")}>
              <input type="radio" name="startsAt" value={slot} checked={field.value === slot} onChange={() => { void helpers.setTouched(true, false); void helpers.setValue(slot); }} className="sr-only" />
              {formatTime(slot, query.data.timezone)}
            </label>
          ))}
        </div>
      )}
      <FieldMessage>{meta.touched ? meta.error : null}</FieldMessage>
    </fieldset>
  );
}
