"use client";
import { Badge, type Tone } from "@/components/ui/badge";
import { DataTable, type Column } from "@/components/ui/data-table";

export type ResultItem = { id: string; name: string; value: string | null; unit: string | null; low: string | null; high: string | null; flag: "LOW" | "NORMAL" | "HIGH" | null };
const FLAGS: Record<NonNullable<ResultItem["flag"]>, [string, Tone]> = { LOW: ["Low", "warn"], NORMAL: ["Normal", "good"], HIGH: ["High", "bad"] };
const trim = (value: string): string => String(Number(value));

// Shows the normal range that applied when the test was ordered.
export const showRange = ({ low, high }: Pick<ResultItem, "low" | "high">): string => (low && high ? `${trim(low)} - ${trim(high)}` : low ? `≥ ${trim(low)}` : high ? `≤ ${trim(high)}` : "");

const COLUMNS: Column<ResultItem>[] = [
  { label: "Test", hideLabelOnMobile: true, render: (row) => <span className="font-semibold">{row.name}</span> },
  { label: "Result", render: (row) => (row.value === null ? <span className="text-ink-faint">-</span> : <span className="font-semibold">{row.value} {row.unit}</span>) },
  { label: "Normal range", render: (row) => showRange(row) }, { label: "Note", render: (row) => row.flag && <Badge tone={FLAGS[row.flag][1]}>{FLAGS[row.flag][0]}</Badge> },
];

export const ResultTable = ({ items }: { items: ResultItem[] }) => <DataTable caption="Lab results" rows={items} columns={COLUMNS} rowKey={(row) => row.id} />;
