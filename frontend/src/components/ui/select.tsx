"use client";
import { ChevronDown } from "@/components/ui/icons";
import type { SelectHTMLAttributes } from "react";
import type { Option } from "@/constants/labels";
import { useText } from "@/i18n/use-text";
import { cn } from "@/utils/cn";
import { controlClass } from "./control";

type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & { options: Option[]; placeholder?: string };

export function Select({ options, placeholder, className, "aria-label": name, ...props }: SelectProps) {
  const { say } = useText();
  return (
    <span className={cn("relative block", className)}>
      <select className={cn(controlClass, "h-10 appearance-none pe-9")} aria-label={name && say(name)} {...props}>
        {placeholder !== undefined && <option value="">{say(placeholder)}</option>}
        {options.map((option) => <option key={option.value} value={option.value}>{say(option.label)}</option>)}
      </select>
      <ChevronDown className="pointer-events-none absolute top-3 end-3 size-4 text-ink-faint" aria-hidden />
    </span>
  );
}
