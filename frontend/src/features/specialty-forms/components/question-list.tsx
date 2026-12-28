"use client";
import { FieldArray } from "formik";
import { Plus, X } from "lucide-react";
import { CheckboxField, SelectField, TextareaField, TextField } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { toOptions } from "@/constants/labels";
import { useText } from "@/i18n/use-text";
import { hasOptions, newQuestion, type Question } from "../questions";
import { FIELD_TYPE_LABELS } from "../service";

// Edits the list of questions in a form.
export function QuestionList({ questions, minimum = 1 }: { questions: Question[]; minimum?: number }) {
  const { say } = useText();
  return (
    <FieldArray name="fields">
      {(list) => (
        <>
          {questions.map((question, index) => (
            <fieldset key={question.key} className="rounded-control border border-line p-4">
              <legend className="px-1.5 text-sm font-bold">{say("Question")} {index + 1}</legend>
              <div className="grid gap-4 sm:grid-cols-[2fr_1fr]"><TextField name={`fields.${index}.label`} label="Question" required /><SelectField name={`fields.${index}.type`} label="Answer type" required options={toOptions(FIELD_TYPE_LABELS)} /></div>
              {hasOptions(question.type) && <TextareaField name={`fields.${index}.optionsText`} label="Options" required hint="One option per line" className="mt-4" />}
              <div className="mt-3 flex items-center justify-between"><CheckboxField name={`fields.${index}.required`} label="Required" />{questions.length > minimum && <Button variant="quiet" size="sm" onClick={() => list.remove(index)}><X className="size-4" aria-hidden /> {say("Remove question")} {index + 1}</Button>}</div>
            </fieldset>
          ))}
          <Button variant="secondary" size="sm" onClick={() => list.push(newQuestion())}><Plus className="size-4" aria-hidden /> Add question</Button>
        </>
      )}
    </FieldArray>
  );
}
