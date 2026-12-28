"use client";
import { FieldArray } from "formik";
import { Plus, X } from "lucide-react";
import * as Yup from "yup";
import { AppForm } from "@/components/forms/app-form";
import { CheckboxField, FormActions, SelectField, TextareaField, TextField } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { SPECIALTY_LABELS, toOptions } from "@/constants/labels";
import { KEYS } from "@/constants/query-keys";
import { useSave } from "@/hooks/use-save";
import { chosen, required } from "@/utils/validation";
import { FIELD_TYPE_LABELS, saveForm, type FieldType, type SpecialtyForm } from "../service";

type Question = { key: string; label: string; type: FieldType; required: boolean; optionsText: string };
const hasOptions = (type: unknown): boolean => type === "select" || type === "multiselect";
const splitOptions = (text?: string): string[] => [...new Set((text ?? "").split("\n").map((line) => line.trim()).filter(Boolean))];
const newKey = (): string => `q${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}`;

const builderSchema = Yup.object({
  name: required("Form name", 120), specialty: chosen("Specialty"),
  fields: Yup.array().of(Yup.object({ label: required("Question", 120), type: chosen("Answer type"), optionsText: Yup.string().test("two", "Write at least two options, one per line", (text, context) => !hasOptions(context.parent.type) || splitOptions(text).length >= 2) })).min(1, "Add at least one question"),
});

// Edits the questions of a specialty form. Saving creates a new version.
export function FormBuilder({ form, onClose }: { form?: SpecialtyForm; onClose: () => void }) {
  const save = useSave({ save: saveForm, refresh: [KEYS.forms], success: "Form saved", showError: false });
  const questions: Question[] = form?.fields.map((field) => ({ ...field, optionsText: field.options.join("\n") })) ?? [{ key: newKey(), label: "", type: "text", required: false, optionsText: "" }];
  return (
    <Modal title={form ? `Edit ${form.name.toLowerCase()}` : "New specialty form"} onClose={onClose} width="lg">
      <AppForm
        initialValues={{ name: form?.name ?? "", specialty: (form?.specialty ?? "") as string, isActive: form?.isActive ?? true, fields: questions }} schema={builderSchema}
        onSubmit={async ({ fields, ...values }) => {
          await save.mutateAsync({ id: form?.id, ...values, fields: fields.map(({ optionsText, ...field }) => ({ ...field, options: hasOptions(field.type) ? splitOptions(optionsText) : [] })) });
          onClose();
        }}
      >
        {(state) => (
          <>
            {form && <p className="rounded-control bg-brand-tint px-4 py-2.5 text-sm">Saving creates version {form.version + 1}. Answers already recorded keep their original questions.</p>}
            <div className="grid gap-4 sm:grid-cols-2"><TextField name="name" label="Form name" required /><SelectField name="specialty" label="Specialty" required disabled={Boolean(form)} placeholder="Choose a specialty" options={toOptions(SPECIALTY_LABELS)} /></div>
            <CheckboxField name="isActive" label="Available during visits" />
            <FieldArray name="fields">
              {(list) => (
                <>
                  {state.values.fields.map((question, index) => (
                    <fieldset key={question.key} className="rounded-control border border-line p-4">
                      <legend className="px-1.5 text-sm font-bold">Question {index + 1}</legend>
                      <div className="grid gap-4 sm:grid-cols-[2fr_1fr]"><TextField name={`fields.${index}.label`} label="Question" required /><SelectField name={`fields.${index}.type`} label="Answer type" required options={toOptions(FIELD_TYPE_LABELS)} /></div>
                      {hasOptions(question.type) && <TextareaField name={`fields.${index}.optionsText`} label="Options" required hint="One option per line" className="mt-4" />}
                      <div className="mt-3 flex items-center justify-between"><CheckboxField name={`fields.${index}.required`} label="Required" />{state.values.fields.length > 1 && <Button variant="quiet" size="sm" onClick={() => list.remove(index)}><X className="size-4" aria-hidden /> Remove question {index + 1}</Button>}</div>
                    </fieldset>
                  ))}
                  <Button variant="secondary" size="sm" onClick={() => list.push({ key: newKey(), label: "", type: "text", required: false, optionsText: "" } satisfies Question)}><Plus className="size-4" aria-hidden /> Add question</Button>
                </>
              )}
            </FieldArray>
            <FormActions><Button variant="secondary" onClick={onClose}>Go back</Button><Button type="submit" isLoading={state.isSubmitting}>Save form</Button></FormActions>
          </>
        )}
      </AppForm>
    </Modal>
  );
}
