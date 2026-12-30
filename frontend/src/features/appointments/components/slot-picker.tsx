"use client";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { useField, useFormikContext } from "formik";
import { useEffect } from "react";
import { FieldMessage } from "@/components/forms/fields";
import { ErrorState, Skeleton } from "@/components/ui/states";
import { KEYS } from "@/constants/query-keys";
import { fetchAvailability } from "@/features/doctors/service";
import { useText } from "@/i18n/use-text";
import { cn } from "@/utils/cn";
import { clock, formatTime, localMinutes } from "@/utils/format";

type SlotPickerProps = { doctorId: string; locationId: string; date: string; duration: string; visitTypeId?: string; appointmentId?: string; wantedTime?: number };

// Shows the free times the server reports for a doctor and day.
export function SlotPicker({ doctorId, locationId, date, duration, visitTypeId, appointmentId, wantedTime }: SlotPickerProps) {
  const isReady = Boolean(doctorId && locationId && /^\d{4}-\d{2}-\d{2}$/.test(date));
  const params = { locationId, date, duration, visitTypeId, appointmentId };
  const query = useQuery({
    queryKey: [KEYS.appointments, "slots", doctorId, params], queryFn: ({ signal }) => fetchAvailability(doctorId, params, signal),
    enabled: isReady, placeholderData: undefined, staleTime: 0,
  });
  const { setFieldValue } = useFormikContext();
  const [{ value }] = useField<string>("startsAt");
  const free = query.data;
  const { say } = useText();
  // The time that was clicked in the calendar, or the next free one within half an hour.
  const wanted = wantedTime === undefined ? undefined : free?.slots.find((item) => { const minutes = localMinutes(item, free.timezone); return minutes >= wantedTime && minutes < wantedTime + 30; });
  useEffect(() => { if (wanted && !value) void setFieldValue("startsAt", wanted); }, [wanted, value, setFieldValue]);
  const isTaken = wantedTime !== undefined && Boolean(free?.slots.length) && !wanted && !value;
  return (
    <>
      <SlotChoices query={query} isReady={isReady} />
      {isTaken && <p role="status" className="rounded-control bg-warn-tint px-3 py-2.5 text-sm text-warn">{clock(wantedTime)}: {say("the doctor is not free then. Choose another time.")}</p>}
    </>
  );
}

type FreeTimes = { slots: string[]; timezone: string; isWorkingDay: boolean };

// The buttons for free times, used by staff and by patients who book online.
export function SlotChoices({ query, isReady }: { query: UseQueryResult<FreeTimes>; isReady: boolean }) {
  const { say } = useText();
  const [field, meta, helpers] = useField<string>("startsAt");
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-semibold">{say("Time")} <span className="text-bad" aria-hidden>*</span>{field.value && query.data && <span className="ms-2 font-normal text-ink-soft">{formatTime(field.value, query.data.timezone)}</span>}</legend>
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
