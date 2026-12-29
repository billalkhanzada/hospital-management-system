"use client";
import { useQuery } from "@tanstack/react-query";
import * as Yup from "yup";
import { AppForm } from "@/components/forms/app-form";
import { FormActions, SelectField, TextareaField, TextField } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { toOptions } from "@/constants/labels";
import { KEYS } from "@/constants/query-keys";
import { useActiveLocation, usePermissions } from "@/features/auth/hooks";
import { PatientPicker } from "@/features/patients/components/patient-picker";
import { fetchRoles } from "@/features/roles-permissions/service";
import { fetchAssignees } from "@/features/staff/service";
import { useSave } from "@/hooks/use-save";
import { fullName } from "@/utils/format";
import { chosen, optional, required } from "@/utils/validation";
import { PRIORITY_LABELS, saveTask, TASK_TYPE_LABELS, type Task } from "../service";

const taskSchema = Yup.object({ title: required("Title", 150), type: chosen("Type"), priority: chosen("Priority"), locationId: chosen("Location"), description: optional("Description", 5000) });

// datetime-local works in the computer's own time, so convert both ways.
const toLocalInput = (value: string | null): string => { if (!value) return ""; const date = new Date(value); return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16); };

export function TaskFormDialog({ task, onClose }: { task?: Task; onClose: () => void }) {
  const { locationId, locations } = useActiveLocation();
  const { data: people = [] } = useQuery({ queryKey: [KEYS.users, "assignees"], queryFn: fetchAssignees });
  const { can } = usePermissions();
  const { data: roles = [] } = useQuery({ queryKey: [KEYS.roles], queryFn: fetchRoles, enabled: can("users.view") });
  const save = useSave({ save: saveTask, refresh: [KEYS.tasks], success: task ? "Task saved" : "Task created", showError: false });
  const initialValues = {
    title: task?.title ?? "", description: task?.description ?? "", type: (task?.type ?? "TASK") as string, priority: task?.priority ?? "NORMAL", locationId: task?.locationId ?? locationId ?? "", assignedToId: task?.assignedToId ?? "", roleId: task?.roleId ?? "", patientId: task?.patient?.id ?? "", dueAt: toLocalInput(task?.dueAt ?? null),
  };
  return (
    <Modal title={task ? "Edit task" : "New task"} onClose={onClose}>
      <AppForm initialValues={initialValues} schema={taskSchema} onSubmit={async (values) => { await save.mutateAsync({ id: task?.id, ...values, dueAt: values.dueAt ? new Date(values.dueAt).toISOString() : "" }); onClose(); }}>
        {(form) => (
          <>
            <TextField name="title" label="Title" required />
            <div className="grid gap-4 sm:grid-cols-2">
              <SelectField name="type" label="Type" required options={toOptions(TASK_TYPE_LABELS)} /><SelectField name="priority" label="Priority" required options={toOptions(PRIORITY_LABELS)} />
              <SelectField name="locationId" label="Location" required placeholder="Choose a location" options={locations.map((item) => ({ value: item.id, label: item.name }))} /><SelectField name="assignedToId" label="Assigned to" placeholder="Nobody yet" options={people.map((person) => ({ value: person.id, label: fullName(person) }))} />
              {roles.length > 0 && <SelectField name="roleId" label="Or anyone with this role" placeholder="No role" options={roles.map((role) => ({ value: role.id, label: role.name }))} />}<TextField name="dueAt" label="Due" type="datetime-local" />
            </div>
            <PatientPicker name="patientId" label="Patient" initial={task?.patient} /><TextareaField name="description" label="Description" />
            <FormActions><Button variant="secondary" onClick={onClose}>Go back</Button><Button type="submit" isLoading={form.isSubmitting}>{task ? "Save task" : "Create task"}</Button></FormActions>
          </>
        )}
      </AppForm>
    </Modal>
  );
}
