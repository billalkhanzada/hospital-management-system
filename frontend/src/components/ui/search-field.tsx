"use client";
import { Search } from "@/components/ui/icons";
import { useEffect, useState } from "react";
import { useDebounced } from "@/hooks/use-debounced";
import { useText } from "@/i18n/use-text";
import { cn } from "@/utils/cn";
import { controlClass } from "./control";

type SearchFieldProps = { label: string; onSearch: (text: string) => void; className?: string };

// Reports the text only after typing pauses.
export function SearchField({ label, onSearch, className }: SearchFieldProps) {
  const { say } = useText();
  const [text, setText] = useState("");
  const settled = useDebounced(text.trim());
  // eslint-disable-next-line react-hooks/exhaustive-deps -- run only when the text settles
  useEffect(() => { onSearch(settled); }, [settled]);
  return (
    <span className={cn("relative block", className)}>
      <Search className="pointer-events-none absolute top-3 start-3 size-4 text-ink-faint" aria-hidden />
      <input type="search" aria-label={say(label)} placeholder={say(label)} value={text} maxLength={80} onChange={(event) => setText(event.target.value)} className={cn(controlClass, "h-10 ps-9")} />
    </span>
  );
}
