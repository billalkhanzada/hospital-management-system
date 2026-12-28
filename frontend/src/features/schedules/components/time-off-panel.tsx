"use client";
import { useText } from "@/i18n/use-text";
import { useState } from "react";
import * as Yup from "yup";
import { AppForm } from "@/components/forms/app-form";
import { FormActions, TextField } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Modal } from "@/components/ui/modal";
import { Panel } from "@/components/ui/panel";
import { KEYS } from "@/constants/query-keys";
import { useCurrentUser, usePermissions } from "@/features/auth/hooks";
import { addTimeOff, removeTimeOff } from "@/features/doctors/service";
import type { DoctorProfile, TimeOff } from "@/features/doctors/types";
import { useSave } from "@/hooks/use-save";
import { formatDay, localDay } from "@/utils/format";
import { chosen, optional } from "@/utils/validation";

const timeOffSchema = Yup.object({ startsOn: chosen("First day"), endsOn: chosen("Last day").test("order", "Must not be before the first day", (value, context) => !value || value >= (context.parent.startsOn ?? "")), reason: optional("Reason", 190) });

export function TimeOffPanel({ doctor }: { doctor: DoctorProfile }) {
  const { say } = useText();
  const { can } = usePermissions();
  const { timezone } = useCurrentUser().organization;
  const [isAdding, setIsAdding] = useState(false);
  const [removing, setRemoving] = useState<TimeOff | null>(null);
  const refresh = [KEYS.doctors, KEYS.appointments];
  const add = useSave({ save: addTimeOff, refresh, success: "Time off added", showError: false });
  const remove = useSave({ save: removeTimeOff, refresh, success: "Time off removed" });
  const canEdit = can("schedules.manage");
  // The stored end is exclusive, so the last day is one millisecond earlier.
  const describe = (entry: TimeOff): string => {
    const [first, last] = [localDay(entry.startsAt, timezone), localDay(new Date(Date.parse(entry.endsAt) - 1), timezone)];
    return first === last ? formatDay(first) : `${formatDay(first)} to ${formatDay(last)}`;
  };
  return (
    <Panel title="Time off" actions={canEdit && <Button size="sm" variant="secondary" onClick={() => setIsAdding(true)}>Add time off</Button>}>
      {doctor.timeOff.length ? (
        <ul className="space-y-3">
          {doctor.timeOff.map((entry) => (
            <li key={entry.id} className="flex items-start justify-between gap-3"><div><p className="font-semibold">{describe(entry)}</p>{entry.reason && <p className="text-sm text-ink-soft">{entry.reason}</p>}</div>{canEdit && <Button size="sm" variant="quiet" onClick={() => setRemoving(entry)}>Remove</Button>}</li>
          ))}
        </ul>
      ) : <p className="text-ink-soft">{say("No time off planned.")}</p>}
      {isAdding && (
        <Modal title="Add time off" onClose={() => setIsAdding(false)} width="sm">
          <AppForm initialValues={{ startsOn: "", endsOn: "", reason: "" }} schema={timeOffSchema} onSubmit={async (values) => { await add.mutateAsync({ id: doctor.id, ...values }); setIsAdding(false); }}>
            {(form) => (
              <>
                <div className="grid gap-4 sm:grid-cols-2"><TextField name="startsOn" label="First day" type="date" required /><TextField name="endsOn" label="Last day" type="date" required /></div><TextField name="reason" label="Reason" />
                <FormActions><Button variant="secondary" onClick={() => setIsAdding(false)}>Go back</Button><Button type="submit" isLoading={form.isSubmitting}>Add time off</Button></FormActions>
              </>
            )}
          </AppForm>
        </Modal>
      )}
      {removing && <ConfirmDialog title="Remove this time off?" confirmLabel="Remove time off" isLoading={remove.isPending} onClose={() => setRemoving(null)} onConfirm={() => remove.mutate({ id: doctor.id, timeOffId: removing.id }, { onSuccess: () => setRemoving(null) })}>Patients can be booked on {describe(removing)} again.</ConfirmDialog>}
    </Panel>
  );
}
