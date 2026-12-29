"use client";
import { useField, useFormikContext } from "formik";
import { useId, type InputHTMLAttributes, type ReactNode } from "react";
import { controlClass } from "@/components/ui/control";
import { Select } from "@/components/ui/select";
import type { Option } from "@/constants/labels";
import { useText } from "@/i18n/use-text";
import { cn } from "@/utils/cn";

type BaseProps = { name: string; label: string; required?: boolean; hint?: string; className?: string };

export function FieldMessage({ id, children }: { id?: string; children?: ReactNode }) {
  const { show } = useText();
  return children ? <p id={id} role="alert" className="mt-1 text-[0.8125rem] text-bad">{show(children)}</p> : null;
}

// Connects one field to Formik. Typing marks it as touched so errors show live.
const useControl = (name: string, onPick?: (value: string) => void) => {
  const [field, meta, helpers] = useField<string>(name);
  const { validateForm } = useFormikContext();
  const id = useId();
  const error = meta.touched && typeof meta.error === "string" ? meta.error : undefined;
  const change = (value: string): void => { 
    void helpers.setTouched(true, false);
    void helpers.setValue(value);
    if (!onPick) return;
    onPick(value);
    // Several fields changed at once, so the form is checked again when all of them are in place.
    window.setTimeout(() => void validateForm());
  };
  return { field, id, error, change };
};

type FrameProps = BaseProps & { id: string; error?: string; children: ReactNode };

function FieldFrame({ id, label, required, hint, error, className, children }: FrameProps) {
  const { say } = useText();
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">{say(label)} {required && <span className="text-bad" aria-hidden>*</span>}</label>
      {children}
      {hint && !error && <p id={`${id}-hint`} className="mt-1 text-[0.8125rem] text-ink-faint">{say(hint)}</p>}
      <FieldMessage id={`${id}-error`}>{error}</FieldMessage>
    </div>
  );
}

const describe = (id: string, error?: string, hint?: string): string | undefined => (error ? `${id}-error` : hint ? `${id}-hint` : undefined);

type TextFieldProps = BaseProps & Pick<InputHTMLAttributes<HTMLInputElement>, "type" | "autoComplete" | "inputMode" | "placeholder" | "disabled" | "min" | "max" | "step" | "maxLength" | "list"> & { onPick?: (value: string) => void };

export function TextField({ name, label, required, hint, className, type = "text", onPick, ...input }: TextFieldProps) {
  const { field, id, error, change } = useControl(name, onPick);
  return (
    <FieldFrame {...{ id, name, label, required, hint, error, className }}>
      <input
        id={id} name={name} type={type} value={field.value ?? ""} onBlur={field.onBlur} onChange={(event) => change(event.target.value)}
        aria-required={required} aria-invalid={Boolean(error)} aria-describedby={describe(id, error, hint)} className={cn(controlClass, "h-10")} {...input}
      />
    </FieldFrame>
  );
}

export function TextareaField({ name, label, required, hint, className, rows = 3 }: BaseProps & { rows?: number }) {
  const { field, id, error, change } = useControl(name);
  return (
    <FieldFrame {...{ id, name, label, required, hint, error, className }}>
      <textarea
        id={id} name={name} rows={rows} value={field.value ?? ""} onBlur={field.onBlur} onChange={(event) => change(event.target.value)}
        aria-required={required} aria-invalid={Boolean(error)} aria-describedby={describe(id, error, hint)} className={cn(controlClass, "py-2")}
      />
    </FieldFrame>
  );
}

type SelectFieldProps = BaseProps & { options: Option[]; placeholder?: string; disabled?: boolean; onPick?: (value: string) => void };

export function SelectField({ name, label, required, hint, className, options, placeholder, disabled, onPick }: SelectFieldProps) {
  const { field, id, error, change } = useControl(name, onPick);
  return (
    <FieldFrame {...{ id, name, label, required, hint, error, className }}>
      <Select
        id={id} name={name} value={field.value ?? ""} options={options} placeholder={placeholder} disabled={disabled} onBlur={field.onBlur}
        onChange={(event) => change(event.target.value)} aria-required={required} aria-invalid={Boolean(error)} aria-describedby={describe(id, error, hint)}
      />
    </FieldFrame>
  );
}

export function CheckboxField({ name, label, hint, className }: BaseProps) {
  const { say } = useText();
  const [field, , helpers] = useField<boolean>(name);
  return (
    <label className={cn("flex items-start gap-3 py-1 text-sm", className)}>
      <input type="checkbox" name={name} checked={Boolean(field.value)} onChange={(event) => void helpers.setValue(event.target.checked)} className="mt-0.5 size-4.5 shrink-0 accent-brand" />
      <span><span className="font-semibold">{say(label)}</span>{hint && <span className="block text-ink-faint">{say(hint)}</span>}</span>
    </label>
  );
}

// Lets people choose several options as checkboxes.
export function CheckboxGroup({ name, label, required, options, className }: BaseProps & { options: Option[] }) {
  const { say } = useText();
  const [field, meta, helpers] = useField<string[]>(name);
  const toggle = (value: string): void => {
    void helpers.setTouched(true, false);
    void helpers.setValue(field.value.includes(value) ? field.value.filter((item) => item !== value) : [...field.value, value]);
  };
  return (
    <fieldset className={className}>
      <legend className="mb-1.5 text-sm font-semibold">{say(label)} {required && <span className="text-bad" aria-hidden>*</span>}</legend>
      <div className="flex flex-wrap gap-x-5 gap-y-2">
        {options.map((option) => (
          <label key={option.value} className="flex min-h-8 items-center gap-2 text-sm">
            <input type="checkbox" checked={field.value.includes(option.value)} onChange={() => toggle(option.value)} className="size-4.5 accent-brand" />{say(option.label)}
          </label>
        ))}
      </div>
      <FieldMessage>{meta.touched && typeof meta.error === "string" ? meta.error : null}</FieldMessage>
    </fieldset>
  );
}

export function FormActions({ children }: { children: ReactNode }) {
  return <div className="flex flex-col-reverse gap-2 pt-3 sm:flex-row sm:justify-end">{children}</div>;
}
