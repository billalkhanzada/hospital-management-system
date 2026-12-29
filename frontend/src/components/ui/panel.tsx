"use client";
import type { ReactNode } from "react";
import { useText } from "@/i18n/use-text";
import { cn } from "@/utils/cn";

type PanelProps = { title?: string; actions?: ReactNode; children: ReactNode; className?: string; flush?: boolean };

export function Panel({ title, actions, children, className, flush }: PanelProps) {
  const { say } = useText();
  return (
    <section className={cn("rounded-panel bg-surface shadow-panel print:shadow-none", className)}>
      {title && (
        <header className="flex min-h-14 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line px-4 py-2 sm:px-5">
          <h2 className="font-bold">{say(title)}</h2>
          {actions}
        </header>
      )}
      <div className={flush ? "" : "p-4 sm:p-5"}>{children}</div>
    </section>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  const { say, show } = useText();
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        <h1 className="text-[1.875rem] leading-tight font-bold tracking-[-0.025em]">{say(title)}</h1>
        {description && <div className="mt-1 text-ink-soft">{show(description)}</div>}
      </div>
      {actions && <div className="no-print flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

// Shows labelled facts such as phone or address.
export function Facts({ items, className }: { items: [string, ReactNode][]; className?: string }) {
  const { say, show } = useText();
  return (
    <dl className={cn("grid gap-x-6 gap-y-4 sm:grid-cols-2", className)}>
      {items.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-[0.8125rem] text-ink-faint">{say(label)}</dt>
          <dd className="mt-0.5 break-words whitespace-pre-line">{show(value) || <span className="text-ink-faint">{say("Not recorded")}</span>}</dd>
        </div>
      ))}
    </dl>
  );
}
