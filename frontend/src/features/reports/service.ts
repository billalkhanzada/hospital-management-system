import { downloadFile, getJson } from "@/lib/api";
import type { Named, Permission } from "@/types/api";

export type ReportColumn = { key: string; label: string; type: "text" | "number" | "money" | "percent" | "date" | "datetime" };
export type ReportRow = Record<string, string | number | null>;
export type Report = { columns: ReportColumn[]; rows: ReportRow[]; totals: ReportRow | null };
export type ReportParams = { from: string; to: string; locationId: string | null };

export const REPORTS: { kind: string; label: string; measure: string; permission: Permission }[] = [
  { kind: "appointments", label: "Appointments", measure: "total", permission: "reports.view" }, { kind: "patients", label: "New patients", measure: "total", permission: "reports.view" },
  { kind: "visits", label: "Visits", measure: "total", permission: "reports.view" }, { kind: "doctors", label: "Doctor performance", measure: "total", permission: "reports.view" },
  { kind: "staff", label: "Staff activity", measure: "actions", permission: "users.view" }, { kind: "revenue", label: "Revenue", measure: "total", permission: "reports.financial" },
  { kind: "payments", label: "Payments", measure: "received", permission: "reports.financial" }, { kind: "profit", label: "Profit and loss", measure: "profit", permission: "reports.financial" }, { kind: "locations", label: "Location comparison", measure: "total", permission: "reports.view" },
];

export type Metric = { key: string; label: string; definition: string; total: number | null };
export type CompareParams = { from: string; to: string; locationId: string | null; doctorId: string; visitTypeId: string };
export type Compare = { metrics: Metric[]; rows: { location: Named; values: Record<string, number | null> }[] };
export type MetricList = { label: string; definition: string; total: number; items: { id: string; locationId: string; title: string; detail: string; at: string | null; link: string | null }[] };
export const fetchCompare = (params: CompareParams, signal?: AbortSignal) => getJson<Compare>("/reports/operations", params, signal);
export const exportCompare = (params: CompareParams) => downloadFile("/reports/operations/export", `locations-${params.from}-to-${params.to}.csv`, params);
export const fetchMetric = (key: string, params: CompareParams) => getJson<MetricList>(`/reports/operations/${key}`, params);

export const fetchReport = (kind: string, params: ReportParams, signal?: AbortSignal) => getJson<Report>(`/reports/${kind}`, params, signal);
export const exportReport = (kind: string, params: ReportParams) => downloadFile(`/reports/${kind}/export`, `${kind}-${params.from}-to-${params.to}.csv`, params);
