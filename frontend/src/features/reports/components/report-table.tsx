"use client";
import { useText } from "@/i18n/use-text";
import { cn } from "@/utils/cn";
import { useCurrentUser } from "@/features/auth/hooks";
import { formatDateTime, formatDay, formatMoney, formatNumber } from "@/utils/format";
import type { Report, ReportColumn } from "../service";

type ReportTableProps = { report: Report; measure: string; caption: string; currency: string };

// Shows a report with a bar behind its main measure, so rows compare at a glance.
export function ReportTable({ report, measure, caption, currency }: ReportTableProps) {
  const { say } = useText();
  const { organization } = useCurrentUser();
  const largest = Math.max(1, ...report.rows.map((row) => Number(row[measure] ?? 0)));
  const show = (column: ReportColumn, value: string | number | null | undefined): string => {
    if (value === null || value === undefined) return "";
    if (column.type === "money") return formatMoney(value, currency);
    if (column.type === "number") return formatNumber(Number(value));
    if (column.type === "percent") return `${value}%`;
    if (column.type === "date") return formatDay(String(value)) || String(value);
    if (column.type === "datetime") return formatDateTime(String(value), organization.timezone);
    return String(value);
  };
  const isNumeric = (column: ReportColumn): boolean => ["money", "number", "percent"].includes(column.type);
  const cell = "px-3 py-3 first:ps-5 last:pe-5 whitespace-nowrap";
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead className="border-b border-line text-[0.8125rem] text-ink-soft">
          <tr>{report.columns.map((column) => <th key={column.key} scope="col" className={cn(cell, "py-2.5 font-semibold", isNumeric(column) ? "text-end" : "text-start")}>{say(column.label)}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-line">
          {report.rows.map((row, index) => (
            <tr key={index}>
              {report.columns.map((column, position) => (
                <td key={column.key} className={cn(cell, isNumeric(column) && "text-end", position === 0 && "font-semibold")}>
                  {show(column, row[column.key])}
                  {column.key === measure && <span className="mt-1.5 block h-1.5 min-w-24 rounded-e-sm bg-canvas" aria-hidden><span className="block h-full rounded-e-sm bg-brand" style={{ width: `${(Number(row[measure] ?? 0) / largest) * 100}%` }} /></span>}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        {report.totals && <tfoot className="border-t-2 border-line font-bold"><tr>{report.columns.map((column, index) => <td key={column.key} className={cn(cell, isNumeric(column) && "text-end")}>{index === 0 ? "Total" : show(column, report.totals?.[column.key])}</td>)}</tr></tfoot>}
      </table>
    </div>
  );
}
