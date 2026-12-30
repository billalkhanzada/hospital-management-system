"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "@/components/ui/icons";
import { cn } from "@/utils/cn";
import { addDays, formatLongDay, formatMonth, startOfWeek } from "@/utils/format";

const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
const moveMonth = (month: string, step: number): string => { const date = new Date(`${month}-01`); date.setUTCMonth(date.getUTCMonth() + step); return date.toISOString().slice(0, 7); };

type MiniMonthProps = { day: string; today: string; isWeek: boolean; onPick: (day: string) => void };

// A small month for jumping to any day. In the week view it marks the whole week.
export function MiniMonth({ day, today, isWeek, onPick }: MiniMonthProps) {
  const [month, setMonth] = useState(day.slice(0, 7));
  const first = startOfWeek(`${month}-01`);
  const days = Array.from({ length: 42 }, (_, index) => addDays(first, index));
  const isChosen = (item: string): boolean => (isWeek ? startOfWeek(item) === startOfWeek(day) : item === day);
  return (
    <section aria-label={formatMonth(month)}>
      <div className="mb-1 flex items-center justify-between">
        <p className="ps-2 text-sm font-semibold" aria-live="polite">{formatMonth(month)}</p>
        <span className="flex">
          <Button variant="quiet" size="sm" className="px-2" aria-label="Previous month" onClick={() => setMonth(moveMonth(month, -1))}><ChevronLeft className="size-3.5 rtl:-scale-x-100" aria-hidden /></Button>
          <Button variant="quiet" size="sm" className="px-2" aria-label="Next month" onClick={() => setMonth(moveMonth(month, 1))}><ChevronRight className="size-3.5 rtl:-scale-x-100" aria-hidden /></Button>
        </span>
      </div>
      <div className="grid grid-cols-7 text-center text-xs">
        {WEEKDAYS.map((name) => <span key={name} className="py-1.5 text-ink-faint" aria-hidden>{name}</span>)}
        {days.map((item) => (
          <button
            key={item} type="button" aria-label={formatLongDay(item)} aria-pressed={isChosen(item)} aria-current={item === today ? "date" : undefined} onClick={() => onPick(item)}
            className={cn("mx-auto grid h-8 w-full place-items-center tabular-nums", isWeek ? "first:rounded-s-full" : "max-w-8 rounded-full", isChosen(item) ? (isWeek ? "bg-brand-tint font-semibold text-brand" : "bg-brand font-semibold text-on-brand") : "hover:bg-ink/7", !isChosen(item) && !item.startsWith(month) && "text-ink-faint/70", item === today && !(isChosen(item) && !isWeek) && "font-bold text-brand")}
          >{Number(item.slice(8))}</button>
        ))}
      </div>
    </section>
  );
}
