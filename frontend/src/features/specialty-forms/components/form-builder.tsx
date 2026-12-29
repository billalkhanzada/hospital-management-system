"use client";
import { useText } from "@/i18n/use-text";
import * as Yup from "yup";
import { CheckboxField, SelectField, TextField } from "@/components/forms/fields";
import { FormDialog } from "@/components/forms/form-dialog";
import { SPECIALTY_LABELS, toOptions } from "@/constants/labels";
import { KEYS } from "@/constants/query-keys";
import { chosen, required } from "@/utils/validation";
import { newQuestion, questionsSchema, toFields, toQuestions } from "../questions";
import { saveForm, type SpecialtyForm } from "../service";
import { QuestionList } from "./question-list";

const builderSchema = Yup.object({ name: required("Form name", 120), specialty: chosen("Specialty"), fields: questionsSchema.min(1, "Add at least one question") });

// Edits the questions of a specialty form. Saving creates a new version.
export function FormBuilder({ form, onClose }: { form?: SpecialtyForm; onClose: () => void }) {
  const { say } = useText();
  const initialValues = { name: form?.name ?? "", specialty: (form?.specialty ?? "") as string, isActive: form?.isActive ?? true, fields: form ? toQuestions(form.fields) : [newQuestion()] };
  return (
    <FormDialog
      title={form ? `Edit ${form.name.toLowerCase()}` : "New specialty form"} width="lg" onClose={onClose} initialValues={initialValues} schema={builderSchema} submitLabel="Save form" refresh={[KEYS.forms]} success="Form saved"
      save={({ fields, ...values }) => saveForm({ id: form?.id, ...values, fields: toFields(fields) })}
    >
      {(state) => (
        <>
          {form && <p className="rounded-control bg-brand-tint px-4 py-2.5 text-sm">{say("Saving creates version")}{" "}{form.version + 1}{say(". Answers already recorded keep their original questions.")}</p>}
          <div className="grid gap-4 sm:grid-cols-2"><TextField name="name" label="Form name" required /><SelectField name="specialty" label="Specialty" required disabled={Boolean(form)} placeholder="Choose a specialty" options={toOptions(SPECIALTY_LABELS)} /></div>
          <CheckboxField name="isActive" label="Available during visits" />
          <QuestionList questions={state.values.fields} />
        </>
      )}
    </FormDialog>
  );
}
