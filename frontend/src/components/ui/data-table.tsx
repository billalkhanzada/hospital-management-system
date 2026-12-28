"use client";
import type { ReactNode } from "react";
import { cn } from "@/utils/cn";

export type Column<T> = { label: string; render: (row: T) => ReactNode; align?: "right"; hideLabelOnMobile?: boolean };
type DataTableProps<T> = { caption: string; rows: T[]; columns: Column<T>[]; rowKey: (row: T) => string; footer?: ReactNode };

// A table on wide screens and a list of labelled rows on phones.
export function DataTable<T>({ caption, rows, columns, rowKey, footer }: DataTableProps<T>) {
  return (
    <table className="w-full text-left text-sm max-md:block">
      <caption className="sr-only">{caption}</caption>
      <thead className="border-b border-line text-[0.8125rem] text-ink-soft max-md:sr-only">
        <tr>{columns.map((column) => <th key={column.label} scope="col" className={cn("px-3 py-2.5 font-semibold first:pl-5 last:pr-5", column.align === "right" && "text-right")}>{column.label}</th>)}</tr>
      </thead>
      <tbody className="divide-y divide-line max-md:block">
        {rows.map((row) => (
          <tr key={rowKey(row)} className="hover:bg-canvas/70 max-md:block max-md:px-4 max-md:py-3">
            {columns.map((column) => {
              const content = column.render(row);
              return (
              <td key={column.label} className={cn("px-3 py-3 align-middle first:pl-5 last:pr-5 max-md:flex max-md:items-center max-md:justify-between max-md:gap-4 max-md:px-0! max-md:py-1", column.align === "right" && "md:text-right", !content && "max-md:hidden")}>
                <span className={cn("shrink-0 text-ink-faint md:hidden", column.hideLabelOnMobile && "hidden")} aria-hidden>{column.label}</span>
                <span className={cn("min-w-0", !column.hideLabelOnMobile && "max-md:text-right")}>{content}</span>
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
