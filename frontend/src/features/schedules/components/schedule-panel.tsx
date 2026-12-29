"use client";
import { useText } from "@/i18n/use-text";
import { FieldArray, getIn } from "formik";
import { Plus, X } from "@/components/ui/icons";
import * as Yup from "yup";
import { AppForm } from "@/components/forms/app-form";
import { FieldMessage, FormActions, SelectField, TextField } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { WEEK_ORDER, WEEKDAYS } from "@/constants/labels";
import { KEYS } from "@/constants/query-keys";
import { useActiveLocation, usePermissions } from "@/features/auth/hooks";
import { saveSchedule } from "@/features/doctors/service";
import type { DoctorProfile } from "@/features/doctors/types";
import { useSave } from "@/hooks/use-save";
import { clock, minutesToTime, timeToMinutes } from "@/utils/format";
import { chosen } from "@/utils/validation";

type ShiftValues = { locationId: string; weekday: string; from: string; to: string };

const overlaps = (shifts: ShiftValues[]): boolean => shifts.some((a, index) => shifts.some((b, other) => index < other && a.weekday === b.weekday && a.from < b.to && b.from < a.to));
const scheduleSchema = Yup.object({
  shifts: Yup.array().of(Yup.object({ locationId: chosen("Location"), weekday: chosen("Day"), from: chosen("Start"), to: chosen("End").test("order", "Must be after the start", (value, context) => !value || value > (context.parent.from ?? "")) }))
    .test("overlap", "Two shifts on the same day overlap", (shifts) => !overlaps((shifts ?? []) as ShiftValues[])),
});

// Shows the weekly shifts, and edits them for people with permission.
export function SchedulePanel({ doctor }: { doctor: DoctorProfile }) {
  const { say } = useText();
  const { can } = usePermissions();
  const { locations } = useActiveLocation();
  const save = useSave({ save: saveSchedule, refresh: [KEYS.doctors, KEYS.appointments], success: "Schedule saved", showError: false });
  const editable = doctor.locations.filter((item) => locations.some((location) => location.id === item.id));
  if (!can("schedules.manage") || !editable.length) return <ReadOnlySchedule doctor={doctor} />;
  const shifts: ShiftValues[] = doctor.schedules.filter((shift) => editable.some((item) => item.id === shift.locationId)).toSorted((a, b) => ((a.weekday + 6) % 7) - ((b.weekday + 6) % 7) || a.startsAt - b.startsAt)
    .map((shift) => ({ locationId: shift.locationId, weekday: String(shift.weekday), from: minutesToTime(shift.startsAt), to: minutesToTime(shift.endsAt) }));
  const submit = (values: { shifts: ShiftValues[] }) => save.mutateAsync({ id: doctor.id, shifts: values.shifts.map((shift) => ({ locationId: shift.locationId, weekday: Number(shift.weekday), startsAt: timeToMinutes(shift.from), endsAt: timeToMinutes(shift.to) })) });
  return (
    <Panel title="Weekly schedule">
      <AppForm initialValues={{ shifts }} schema={scheduleSchema} onSubmit={submit}>
        {(form) => {
          const problem: unknown = getIn(form.errors, "shifts");
          return (
            <FieldArray name="shifts">
              {(list) => (
                <>
                  {!form.values.shifts.length && <p className="text-ink-soft">{say("No working hours yet. Patients can be booked after you add a shift.")}</p>}
                  <ul className="space-y-3 max-sm:divide-y max-sm:divide-line">
                    {form.values.shifts.map((_, index) => (
                      <li key={index} className="grid grid-cols-2 items-start gap-2 max-sm:pb-3 sm:grid-cols-[1.2fr_1.4fr_1fr_1fr_2.5rem]">
                        <SelectField name={`shifts.${index}.weekday`} label="Day" options={WEEK_ORDER.map((day) => ({ value: String(day), label: WEEKDAYS[day] }))} />
                        <SelectField name={`shifts.${index}.locationId`} label="Location" options={editable.map((item) => ({ value: item.id, label: item.name }))} />
                        <TextField name={`shifts.${index}.from`} label="Start" type="time" /><TextField name={`shifts.${index}.to`} label="End" type="time" />
                        <Button variant="quiet" size="icon" aria-label={`Remove shift ${index + 1}`} onClick={() => list.remove(index)} className="sm:mt-7"><X className="size-4" aria-hidden /></Button>
                      </li>
                    ))}
                  </ul>
                  <FieldMessage>{typeof problem === "string" ? problem : null}</FieldMessage>
                  <FormActions>
                    <Button variant="secondary" onClick={() => list.push({ locationId: editable[0]?.id ?? "", weekday: "1", from: "09:00", to: "17:00" })}><Plus className="size-4" aria-hidden /> Add shift</Button>
                    <Button type="submit" disabled={!form.dirty} isLoading={form.isSubmitting}>Save schedule</Button>
                  </FormActions>
                </>
              )}
            </FieldArray>
          );
        }}
      </AppForm>
    </Panel>
  );
}

function ReadOnlySchedule({ doctor }: { doctor: DoctorProfile }) {
  const { say } = useText();
  const names = new Map(doctor.locations.map((item) => [item.id, item.name]));
  return (
    <Panel title="Weekly schedule" flush>
      <dl className="divide-y divide-line">
        {WEEK_ORDER.map((day) => {
          const shifts = doctor.schedules.filter((shift) => shift.weekday === day);
          return <div key={day} className="grid grid-cols-[7rem_1fr] px-4 py-3 sm:px-5"><dt className="font-semibold">{WEEKDAYS[day]}</dt><dd>{shifts.length ? shifts.map((shift) => <p key={shift.id}>{clock(shift.startsAt)}{" "}{say("to")}{" "}{clock(shift.endsAt)} <span className="text-ink-soft">{names.get(shift.locationId)}</span></p>) : <span className="text-ink-faint">{say("Not working")}</span>}</dd></div>;
        })}
      </dl>
    </Panel>
  );
}
