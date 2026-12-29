"use client";
import { FieldArray } from "formik";
import { Plus, X } from "@/components/ui/icons";
import { CheckboxField, SelectField, TextareaField, TextField } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { toOptions } from "@/constants/labels";
import { useText } from "@/i18n/use-text";
import { hasOptions, newQuestion, type Question } from "../questions";
import { FIELD_TYPE_LABELS, SAVES_TO_LABELS } from "../service";

// Files belong to the patient's own forms. Doctors add files on the patient record.
const VISIT_TYPES = toOptions(FIELD_TYPE_LABELS).filter((option) => option.value !== "file");

// Edits the list of questions in a form.
export function QuestionList({ questions, minimum = 1, isForPatients = false }: { questions: Question[]; minimum?: number; isForPatients?: boolean }) {
  const { say } = useText();
  return (
    <FieldArray name="fields">
      {(list) => (
        <>
          {questions.map((question, index) => (
            <fieldset key={question.key} className="rounded-control border border-line p-4">
              <legend className="px-1.5 text-sm font-bold">{say("Question")} {index + 1}</legend>
              <div className="grid gap-4 sm:grid-cols-[2fr_1fr]"><TextField name={`fields.${index}.label`} label="Question" required /><SelectField name={`fields.${index}.type`} label="Answer type" required options={isForPatients ? toOptions(FIELD_TYPE_LABELS) : VISIT_TYPES} /></div>
              {hasOptions(question.type) && <TextareaField name={`fields.${index}.optionsText`} label="Options" required hint="One option per line" className="mt-4" />}
              {(isForPatients || index > 0) && (
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  {isForPatients && <SelectField name={`fields.${index}.savesTo`} label="Save the answer as" placeholder="Only in this form" options={toOptions(SAVES_TO_LABELS)} hint="Fills the patient record without typing it again" className="sm:col-span-2" />}
                  {index > 0 && <SelectField name={`fields.${index}.showKey`} label="Show only after" placeholder="Always show" options={questions.slice(0, index).filter((other) => other.label && other.type !== "file").map((other) => ({ value: other.key, label: other.label }))} />}
                  {question.showKey && index > 0 && <TextField name={`fields.${index}.showValue`} label="was answered with" required hint="The exact answer, for example Yes" />}
                </div>
              )}
              <div className="mt-3 flex items-center justify-between"><CheckboxField name={`fields.${index}.required`} label="Required" />{questions.length > minimum && <Button variant="quiet" size="sm" onClick={() => list.remove(index)}><X className="size-4" aria-hidden /> {say("Remove question")} {index + 1}</Button>}</div>
            </fieldset>
          ))}
          <Button variant="secondary" size="sm" onClick={() => list.push(newQuestion())}><Plus className="size-4" aria-hidden /> Add question</Button>
        </>
      )}
    </FieldArray>
  );
}
