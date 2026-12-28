import type { ReactNode } from "react";
import { cn } from "@/utils/cn";

const TONES = { neutral: "bg-ink/7 text-ink-soft", brand: "bg-brand-tint text-deep", good: "bg-good-tint text-good", warn: "bg-warn-tint text-warn", bad: "bg-bad-tint text-bad" } as const;
export type Tone = keyof typeof TONES;

export function Badge({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return <span className={cn("inline-flex items-center rounded px-2 py-0.5 text-xs font-semibold whitespace-nowrap", TONES[tone])}>{children}</span>;
}
