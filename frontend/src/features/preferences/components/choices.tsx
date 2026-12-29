"use client";
import * as m from "motion/react-m";
import { useId, type ReactNode } from "react";
import type { Option } from "@/constants/labels";
import { useText } from "@/i18n/use-text";
import { cn } from "@/utils/cn";

type ChoiceProps<T extends string> = { label: string; hint?: string; options: (Option & { value: T })[]; value: T; onChange: (value: T) => void };

// A row of keys where the chosen one is lifted. Works with the arrow keys like any radio group.
export function KeyChoice<T extends string>({ label, hint, options, value, onChange }: ChoiceProps<T>) {
  const { say } = useText();
  const name = useId();
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-semibold">{say(label)}</legend>
      <div className="flex w-full gap-1 rounded-[0.8rem] bg-canvas p-1 shadow-well sm:w-fit">
        {options.map((option) => (
          <label key={option.value} className={cn("relative grid h-9 grow cursor-pointer place-items-center rounded-control px-3.5 text-center text-sm leading-tight font-semibold has-focus-visible:outline-2 has-focus-visible:outline-brand pointer-coarse:h-11", option.value === value ? "text-ink" : "text-ink-soft hover:text-ink")}>
            <input type="radio" name={name} value={option.value} checked={option.value === value} onChange={() => onChange(option.value)} className="sr-only" />
            {option.value === value && <m.span layoutId={name} className="absolute inset-0 rounded-control bg-surface shadow-key-plain" aria-hidden />}
            <span className="relative">{say(option.label)}</span>
          </label>
        ))}
      </div>
      {hint && <p className="mt-1.5 text-[0.8125rem] text-ink-faint">{say(hint)}</p>}
    </fieldset>
  );
}

type CardProps<T extends string> = ChoiceProps<T> & { picture: (value: T) => ReactNode; className?: string };

// Shows each choice as a small picture of the result.
export function PictureChoice<T extends string>({ label, hint, options, value, onChange, picture, className = "grid-cols-3" }: CardProps<T>) {
  const { say } = useText();
  const name = useId();
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-semibold">{say(label)}</legend>
      <div className={cn("grid gap-3", className)}>
        {options.map((option) => (
          <label key={option.value} className="group cursor-pointer rounded-panel has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand">
            <input type="radio" name={name} value={option.value} checked={option.value === value} onChange={() => onChange(option.value)} className="sr-only" />
            <span className={cn("block overflow-hidden rounded-[12px] transition-[box-shadow,transform] duration-200 ease-spring group-hover:-translate-y-0.5", option.value === value ? "shadow-[0_0_0_2px_var(--color-surface),0_0_0_4.5px_var(--color-brand)]" : "shadow-key-plain")}>{picture(option.value)}</span>
            <span className={cn("mt-2 block text-center text-sm", option.value === value ? "font-bold" : "text-ink-soft")}>{say(option.label)}</span>
          </label>
        ))}
      </div>
      {hint && <p className="mt-2.5 text-[0.8125rem] text-ink-faint">{say(hint)}</p>}
    </fieldset>
  );
}
