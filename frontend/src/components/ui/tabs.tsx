"use client";
import * as m from "motion/react-m";
import { useId, useRef, type KeyboardEvent, type ReactNode } from "react";
import { useText } from "@/i18n/use-text";
import { cn } from "@/utils/cn";

type TabsProps<T extends string> = { label: string; tabs: { id: T; label: string }[]; active: T; onChange: (id: T) => void; children: ReactNode };

export function Tabs<T extends string>({ label, tabs, active, onChange, children }: TabsProps<T>) {
  const { say, language } = useText();
  const mark = useId();
  const list = useRef<HTMLDivElement>(null);
  const handleKey = (event: KeyboardEvent): void => {
    const forward = language === "UR" ? -1 : 1;
    const step = { ArrowRight: forward, ArrowLeft: -forward }[event.key];
    if (!step) return;
    const index = (tabs.findIndex((tab) => tab.id === active) + step + tabs.length) % tabs.length;
    const next = tabs[index];
    if (next) onChange(next.id);
    list.current?.querySelectorAll<HTMLElement>("[role=tab]")[index]?.focus();
  };
  return (
    <>
      <div ref={list} role="tablist" aria-label={say(label)} onKeyDown={handleKey} className="no-print mb-5 flex gap-6 overflow-x-auto border-b border-line [scrollbar-width:none]">
        {tabs.map((tab) => (
          <button
            key={tab.id} type="button" role="tab" id={`tab-${tab.id}`} aria-selected={tab.id === active} aria-controls="tab-panel" tabIndex={tab.id === active ? 0 : -1} onClick={() => onChange(tab.id)}
            className={cn("relative py-2.5 text-sm font-semibold whitespace-nowrap focus-visible:-outline-offset-2", tab.id === active ? "text-ink" : "text-ink-soft hover:text-ink")}
          >{say(tab.label)}{tab.id === active && <m.span layoutId={mark} className="absolute inset-x-0 bottom-0 h-[3px] rounded-t-full bg-brand" aria-hidden />}</button>
        ))}
      </div>
      <div role="tabpanel" id="tab-panel" aria-labelledby={`tab-${active}`}>{children}</div>
    </>
  );
}
