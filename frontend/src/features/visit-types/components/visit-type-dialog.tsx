"use client";
import { useQuery } from "@tanstack/react-query";
import { FieldArray } from "formik";
import { ArrowUp, Plus, Trash2 } from "@/components/ui/icons";
import * as Yup from "yup";
import { FormDialog } from "@/components/forms/form-dialog";
import { CheckboxField, CheckboxGroup, SelectField, TextField } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { KEYS } from "@/constants/query-keys";
import { fetchCatalog } from "@/features/catalogs/service";
import { useDoctorOptions } from "@/features/doctors/hooks";
import { fetchRoles } from "@/features/roles-permissions/service";
import { useText } from "@/i18n/use-text";
import { chosen, numberIn, required } from "@/utils/validation";
import { saveVisitType, type VisitType } from "../service";

const FINISH_OPTIONS = [{ value: "MANUAL", label: "When someone marks it done" }, { value: "NOTE_SIGNED", label: "When the visit note is signed" }];
const emptyStep = { title: "", roleId: "", dueMinutes: "30", completesOn: "MANUAL" };
const schema = Yup.object({
  name: required("Name", 80), minutes: numberIn("Length", 5, 480).required("Length is required").test("step", "Use steps of 5 minutes", (value) => !value || value % 5 === 0),
  steps: Yup.array().of(Yup.object({ title: required("Step", 120), roleId: chosen("Role"), dueMinutes: numberIn("Time limit", 5, 43_200).required("Time limit is required") })),
});

// One kind of visit: its length, room, doctors, forms and the steps staff follow.
export function VisitTypeDialog({ type, onClose }: { type?: VisitType; onClose: () => void }) {
  const { say } = useText();
  const doctors = useDoctorOptions();
  const { data: roles = [] } = useQuery({ queryKey: [KEYS.roles], queryFn: fetchRoles });
  const { data: forms = [] } = useQuery({ queryKey: [KEYS.catalogs, "form-templates"], queryFn: () => fetchCatalog("form-templates") });
  const initialValues = {
    name: type?.name ?? "", minutes: String(type?.minutes ?? 30), needsRoom: type?.needsRoom ?? false, needsAuthorization: type?.needsAuthorization ?? false, isActive: type?.isActive ?? true, doctorIds: type?.doctors.map((doctor) => doctor.id) ?? [], formIds: type?.forms.map((form) => form.id) ?? [],
    steps: type?.steps.map((step) => ({ title: step.title, roleId: step.roleId, dueMinutes: String(step.dueMinutes), completesOn: step.completesOn as string })) ?? [],
  };
  const save = ({ minutes, steps, ...values }: typeof initialValues) => saveVisitType({ id: type?.id, ...values, minutes: Number(minutes), steps: steps.map((step) => ({ ...step, dueMinutes: Number(step.dueMinutes) })) });
  return (
    <FormDialog title={type ? "Edit visit type" : "New visit type"} width="lg" initialValues={initialValues} schema={schema} save={save} refresh={[KEYS.visitTypes, KEYS.appointments]} success="Visit type saved" submitLabel="Save visit type" onClose={onClose}>
      {({ values }) => (
        <>
          <div className="grid gap-4 sm:grid-cols-2"><TextField name="name" label="Name" required /><TextField name="minutes" label="Length in minutes" required inputMode="numeric" /></div>
          <div className="grid gap-x-4 sm:grid-cols-2"><CheckboxField name="needsRoom" label="Needs a room" hint="Only times with a free room are offered" /><CheckboxField name="needsAuthorization" label="Needs insurance approval" hint="The billing check asks for an authorization number" /></div>
          {doctors.length > 0 && <CheckboxGroup name="doctorIds" label="Doctors, choose none for all doctors" options={doctors} />}
          {forms.length > 0 && <CheckboxGroup name="formIds" label="Forms the patient gets before the visit" options={forms.map((form) => ({ value: form.id, label: form.name }))} />}
          <fieldset className="border-t border-line pt-4">
            <legend className="font-bold">{say("Steps after check-in")}</legend>
            <p className="text-sm text-ink-soft">{say("Finishing one step creates the next task. Visits already under way keep their old steps.")}</p>
            <FieldArray name="steps">
              {(list) => (
                <>
                  <ol className="mt-3 space-y-3">
                    {values.steps.map((_, index) => (
                      <li key={index} className="rounded-control border border-line p-3">
                        <div className="grid gap-3 sm:grid-cols-2">
                          <TextField name={`steps.${index}.title`} label={`Step ${index + 1}`} required /><SelectField name={`steps.${index}.roleId`} label="Role" required placeholder="Choose a role" options={roles.map((role) => ({ value: role.id, label: role.name }))} />
                          <TextField name={`steps.${index}.dueMinutes`} label="Time limit in minutes" required inputMode="numeric" /><SelectField name={`steps.${index}.completesOn`} label="Finished" options={FINISH_OPTIONS} />
                        </div>
                        <div className="mt-2 flex justify-end gap-1">
                          <Button variant="quiet" size="sm" disabled={index === 0} onClick={() => list.swap(index, index - 1)}><ArrowUp className="size-4" aria-hidden /> Move up</Button>
                          <Button variant="quiet" size="sm" onClick={() => list.remove(index)}><Trash2 className="size-4" aria-hidden /> Remove step</Button>
                        </div>
                      </li>
                    ))}
                  </ol>
                  {values.steps.length < 20 && <Button variant="secondary" size="sm" className="mt-3" onClick={() => list.push(emptyStep)}><Plus className="size-4" aria-hidden /> Add step</Button>}
                </>
              )}
            </FieldArray>
          </fieldset>
          <CheckboxField name="isActive" label="Can be booked" />
        </>
      )}
    </FormDialog>
  );
}
