"use client";
import { useField } from "formik";
import { CheckboxField, CheckboxGroup, FieldMessage, SelectField, TextareaField, TextField } from "@/components/forms/fields";
import { cn } from "@/utils/cn";
import type { FormField } from "../service";

const numbers = (quadrant: number, reversed: boolean): string[] => { const list = Array.from({ length: 8 }, (_, index) => `${quadrant}${index + 1}`); return reversed ? list.toReversed() : list; };
// Upper and lower rows as the dentist sees them, in FDI numbers.
const JAWS = [["Upper teeth", [...numbers(1, true), ...numbers(2, false)]], ["Lower teeth", [...numbers(4, true), ...numbers(3, false)]]] as const;

type ChoiceProps = { name: string; label: string; required: boolean };

function ToothChart({ name, label, required }: ChoiceProps) {
  const [field, meta, helpers] = useField<string[]>(name);
  const toggle = (tooth: string): void => { void helpers.setTouched(true, false); void helpers.setValue(field.value.includes(tooth) ? field.value.filter((item) => item !== tooth) : [...field.value, tooth]); };
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-semibold">{label} {required && <span className="text-bad" aria-hidden>*</span>}</legend>
      <div className="space-y-1.5 overflow-x-auto pb-1">
        {JAWS.map(([jaw, teeth]) => (
          <div key={jaw} role="group" aria-label={jaw} className="flex w-max gap-1">
            {teeth.map((tooth, index) => <button key={tooth} type="button" aria-pressed={field.value.includes(tooth)} aria-label={`Tooth ${tooth}`} onClick={() => toggle(tooth)} className={cn("h-10 w-8 border text-xs font-semibold", jaw === "Upper teeth" ? "rounded-t rounded-b-xl" : "rounded-t-xl rounded-b", index === 8 && "ml-2", field.value.includes(tooth) ? "border-brand bg-brand text-on-brand" : "border-line-strong/70 hover:bg-canvas")}>{tooth}</button>)}
          </div>
        ))}
      </div>
      <FieldMessage>{meta.touched && typeof meta.error === "string" ? meta.error : null}</FieldMessage>
    </fieldset>
  );
}

function ScaleField({ name, label, required }: ChoiceProps) {
  const [field, meta, helpers] = useField<string>(name);
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-semibold">{label} {required && <span className="text-bad" aria-hidden>*</span>}</legend>
      <div className="grid max-w-lg grid-cols-11 gap-1">
        {Array.from({ length: 11 }, (_, index) => String(index)).map((value) => (
          <label key={value} className={cn("grid h-10 cursor-pointer place-items-center rounded border text-sm font-semibold has-focus-visible:outline-2 has-focus-visible:outline-brand", String(field.value) === value ? "border-brand bg-brand text-on-brand" : "border-line-strong/70 hover:bg-canvas")}>
            <input type="radio" name={name} value={value} checked={String(field.value) === value} onChange={() => { void helpers.setTouched(true, false); void helpers.setValue(value); }} className="sr-only" />{value}
          </label>
        ))}
      </div>
      <FieldMessage>{meta.touched ? meta.error : null}</FieldMessage>
    </fieldset>
  );
}

// Draws the right input for a question that was configured in settings.
export function AnswerField({ field }: { field: FormField }) {
  const props = { name: field.key, label: field.label, required: field.required };
  const options = field.options.map((value) => ({ value, label: value }));
  if (field.type === "teeth") return <ToothChart {...props} />;
  if (field.type === "scale") return <ScaleField {...props} />;
  if (field.type === "multiselect") return <CheckboxGroup {...props} options={options} />;
  if (field.type === "select") return <SelectField {...props} options={options} placeholder="Choose" />;
  if (field.type === "checkbox") return <CheckboxField {...props} />;
  if (field.type === "textarea") return <TextareaField {...props} />;
  if (field.type === "number") return <TextField {...props} inputMode="decimal" />;
  return <TextField {...props} type={field.type === "date" ? "date" : "text"} />;
}
