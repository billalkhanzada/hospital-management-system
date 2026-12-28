import type { ReactNode } from "react";

// Shows a label beside an icon on hover or keyboard focus.
export function Tooltip({ text, children }: { text: string; children: ReactNode }) {
  return (
    <span className="group/tip relative block">
      {children}
      <span aria-hidden className="pointer-events-none absolute top-1/2 start-full z-40 ms-3 -translate-y-1/2 rounded bg-ink px-2 py-1 text-xs font-semibold whitespace-nowrap text-white opacity-0 transition-opacity group-focus-within/tip:opacity-100 group-hover/tip:opacity-100">{text}</span>
    </span>
  );
}
