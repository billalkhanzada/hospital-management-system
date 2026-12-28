import { ChevronDown } from "lucide-react";
import type { SelectHTMLAttributes } from "react";
import type { Option } from "@/constants/labels";
import { cn } from "@/utils/cn";
import { controlClass } from "./control";

type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & { options: Option[]; placeholder?: string };

export function Select({ options, placeholder, className, ...props }: SelectProps) {
  return (
    <span className={cn("relative block", className)}>
      <select className={cn(controlClass, "h-10 appearance-none pr-9")} {...props}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
      <ChevronDown className="pointer-events-none absolute top-3 right-3 size-4 text-ink-faint" aria-hidden />
    </span>
  );
}
