"use client";
import type { ReactNode } from "react";
import { useText } from "@/i18n/use-text";
import { cn } from "@/utils/cn";

export type Column<T> = { label: string; render: (row: T) => ReactNode; align?: "right"; hideLabelOnMobile?: boolean };
type DataTableProps<T> = { caption: string; rows: T[]; columns: Column<T>[]; rowKey: (row: T) => string; footer?: ReactNode };

// A table on wide screens and a list of labelled rows on phones.
export function DataTable<T>({ caption, rows, columns, rowKey, footer }: DataTableProps<T>) {
  const { say } = useText();
  return (
    <table className="w-full text-start text-sm max-md:block">
      <caption className="sr-only">{say(caption)}</caption>
      <thead className="border-b border-line text-[0.8125rem] text-ink-soft max-md:sr-only">
        <tr>{columns.map((column) => <th key={column.label} scope="col" className={cn("px-3 py-2.5 font-semibold first:ps-5 last:pe-5", column.align === "right" ? "text-end" : "text-start")}>{say(column.label)}</th>)}</tr>
      </thead>
      <tbody className="divide-y divide-line max-md:block">
        {rows.map((row) => (
          <tr key={rowKey(row)} className="hover:bg-canvas/70 max-md:block max-md:px-4 max-md:py-3">
            {columns.map((column) => {
              const content = column.render(row);
              return (
              <td key={column.label} className={cn("px-3 py-3 align-middle first:ps-5 last:pe-5 max-md:flex max-md:items-center max-md:justify-between max-md:gap-4 max-md:px-0! max-md:py-1", column.align === "right" && "md:text-end", !content && "max-md:hidden")}>
                <span className={cn("shrink-0 text-ink-faint md:hidden", column.hideLabelOnMobile && "hidden")} aria-hidden>{say(column.label)}</span>
                <span className={cn("min-w-0", !column.hideLabelOnMobile && "max-md:text-end")}>{typeof content === "string" ? say(content) : content}</span>
              </td>
              );
            })}
          </tr>
        ))}
      </tbody>
      {footer}
    </table>
  );
}
