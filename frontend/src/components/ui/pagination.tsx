"use client";
import { ChevronLeft, ChevronRight } from "@/components/ui/icons";
import { useText } from "@/i18n/use-text";
import type { Page } from "@/types/api";
import { formatNumber } from "@/utils/format";
import { Button } from "./button";

export function Pagination({ data, onPage }: { data: Page<unknown>; onPage: (page: number) => void }) {
  const { language } = useText();
  const lastPage = Math.max(1, Math.ceil(data.total / data.pageSize));
  if (data.total === 0) return null;
  const first = (data.page - 1) * data.pageSize + 1;
  return (
    <nav aria-label="Pages" className="flex items-center justify-between gap-4 border-t border-line px-4 py-2.5 text-sm text-ink-soft sm:px-5">
      <span>{language === "UR" ? `${formatNumber(data.total)} میں سے ${formatNumber(first)} تا ${formatNumber(Math.min(data.total, first + data.pageSize - 1))}` : `${formatNumber(first)} to ${formatNumber(Math.min(data.total, first + data.pageSize - 1))} of ${formatNumber(data.total)}`}</span>
      <span className="flex gap-1">
        <Button variant="quiet" size="icon" aria-label="Previous page" disabled={data.page <= 1} onClick={() => onPage(data.page - 1)}><ChevronLeft className="size-4 rtl:-scale-x-100" aria-hidden /></Button>
        <Button variant="quiet" size="icon" aria-label="Next page" disabled={data.page >= lastPage} onClick={() => onPage(data.page + 1)}><ChevronRight className="size-4 rtl:-scale-x-100" aria-hidden /></Button>
      </span>
    </nav>
  );
}
