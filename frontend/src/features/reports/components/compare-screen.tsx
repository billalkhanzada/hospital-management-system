"use client";
import { useQuery } from "@tanstack/react-query";
import { Download } from "@/components/ui/icons";
import Link from "next/link";
import { useState } from "react";
import { FieldMessage } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { controlClass } from "@/components/ui/control";
import { DataTable } from "@/components/ui/data-table";
import { Modal } from "@/components/ui/modal";
import { PageHeader, Panel } from "@/components/ui/panel";
import { Select } from "@/components/ui/select";
import { QueryView } from "@/components/ui/states";
import { KEYS } from "@/constants/query-keys";
import { useActiveLocation, useCurrentUser, usePermissions } from "@/features/auth/hooks";
import { fetchDoctors } from "@/features/doctors/service";
import { useVisitTypes } from "@/features/visit-types/hooks";
import { useSave } from "@/hooks/use-save";
import { useText } from "@/i18n/use-text";
import { addDays, formatDateTime, formatNumber, fullName, localDay } from "@/utils/format";
import { exportCompare, fetchCompare, fetchMetric, type CompareParams, type Metric } from "../service";

type Opened = { metric: Metric; locationId?: string; place?: string };

// The same six numbers for every location. Each number opens the list behind it.
export function CompareScreen() {
  const { say } = useText();
  const { can } = usePermissions();
  const { organization } = useCurrentUser();
  const { locationId } = useActiveLocation();
  const today = localDay(new Date(), organization.timezone);
  const [filters, setFilters] = useState({ from: addDays(today, -29), to: today, doctorId: "", visitTypeId: "" });
  const [open, setOpen] = useState<Opened | null>(null);
  const doctors = useQuery({ queryKey: [KEYS.doctors, "choices"], queryFn: () => fetchDoctors({ pageSize: 100 }), enabled: can("doctors.view") });
  const visitTypes = useVisitTypes();
  const days = (Date.parse(filters.to) - Date.parse(filters.from)) / 86_400_000;
  const problem = Number.isNaN(days) ? "Choose both dates" : days < 0 ? "The end date is before the start date" : days > 91 ? "Choose 92 days or fewer" : null;
  const params: CompareParams = { ...filters, locationId };
  const query = useQuery({ queryKey: [KEYS.reports, "compare", params], queryFn: ({ signal }) => fetchCompare(params, signal), enabled: !problem });
  const download = useSave({ save: () => exportCompare(params), refresh: [], success: "Report downloaded" });
  const change = (changes: Partial<typeof filters>): void => setFilters({ ...filters, ...changes });
  const label = "text-sm font-semibold";
  const dateClass = `${controlClass} mt-1.5 block h-10 font-normal sm:w-40`;
  return (
    <>
      <PageHeader title="Compare locations" description="Open a number to see the list behind it." actions={<Button variant="secondary" disabled={Boolean(problem)} isLoading={download.isPending} onClick={() => download.mutate()}><Download className="size-4" aria-hidden /> Download CSV</Button>} />
      <div className="mb-5 grid grid-cols-2 items-end gap-3 sm:flex sm:flex-wrap">
        <label className={label}>{say("From")}<input type="date" value={filters.from} onChange={(event) => change({ from: event.target.value })} className={dateClass} /></label>
        <label className={label}>{say("To")}<input type="date" value={filters.to} onChange={(event) => change({ to: event.target.value })} className={dateClass} /></label>
        {can("doctors.view") && <label className={label}>{say("Doctor")}<Select value={filters.doctorId} placeholder="All doctors" options={(doctors.data?.items ?? []).map((item) => ({ value: item.id, label: fullName(item) }))} onChange={(event) => change({ doctorId: event.target.value })} className="mt-1.5 font-normal sm:w-48" /></label>}
        <label className={label}>{say("Visit type")}<Select value={filters.visitTypeId} placeholder="All visit types" options={(visitTypes.data ?? []).map((item) => ({ value: item.id, label: item.name }))} onChange={(event) => change({ visitTypeId: event.target.value })} className="mt-1.5 font-normal sm:w-48" /></label>
        <FieldMessage>{problem}</FieldMessage>
      </div>
      {!problem && (
        <QueryView query={query}>
          {({ metrics, rows }) => (
            <>
              <Panel flush>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <caption className="sr-only">{say("Compare locations")}</caption>
                    <thead className="border-b border-line text-[0.8125rem] text-ink-soft"><tr><th scope="col" className="px-5 py-2.5 text-start font-semibold">{say("Location")}</th>{metrics.map((metric) => <th key={metric.key} scope="col" className="px-3 py-2.5 text-end font-semibold">{say(metric.label)}</th>)}</tr></thead>
                    <tbody className="divide-y divide-line">
                      {rows.map((row) => <tr key={row.location.id}><th scope="row" className="px-5 py-3 text-start font-semibold">{row.location.name}</th>{metrics.map((metric) => <td key={metric.key} className="px-3 py-3 text-end"><Count value={row.values[metric.key]} name={`${metric.label}, ${row.location.name}`} onOpen={() => setOpen({ metric, locationId: row.location.id, place: row.location.name })} /></td>)}</tr>)}
                    </tbody>
                    <tfoot className="border-t-2 border-line font-bold"><tr><th scope="row" className="px-5 py-3 text-start">{say("Total")}</th>{metrics.map((metric) => <td key={metric.key} className="px-3 py-3 text-end"><Count value={metric.total} name={`${metric.label}, total`} onOpen={() => setOpen({ metric })} /></td>)}</tr></tfoot>
                  </table>
                </div>
              </Panel>
              <section className="mt-6"><h2 className="font-bold">{say("What each number means")}</h2><dl className="mt-2 grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2">{metrics.map((metric) => <div key={metric.key}><dt className="font-semibold">{say(metric.label)}</dt><dd className="text-ink-soft">{say(metric.definition)}</dd></div>)}</dl></section>
            </>
          )}
        </QueryView>
      )}
      {open && <MetricDialog opened={open} params={{ ...params, locationId: open.locationId ?? locationId }} onClose={() => setOpen(null)} />}
    </>
  );
}

function Count({ value, name, onOpen }: { value: number | null | undefined; name: string; onOpen: () => void }) {
  const { say } = useText();
  if (value === null || value === undefined) return <span className="font-normal text-ink-faint">{say("31 days or fewer")}</span>;
  return <button type="button" aria-label={`${name}: ${value}`} onClick={onOpen} className="rounded px-1 text-brand hover:underline">{formatNumber(value)}</button>;
}

function MetricDialog({ opened, params, onClose }: { opened: Opened; params: CompareParams; onClose: () => void }) {
  const { say } = useText();
  const { organization, locations } = useCurrentUser();
  const query = useQuery({ queryKey: [KEYS.reports, "metric", opened.metric.key, params], queryFn: () => fetchMetric(opened.metric.key, params), placeholderData: undefined });
  const placeOf = (id: string) => locations.find((item) => item.id === id);
  return (
    <Modal title={opened.metric.label} onClose={onClose} width="lg">
      <p className="mb-4 text-ink-soft">{opened.place && `${opened.place}. `}{say(opened.metric.definition)}</p>
      <QueryView query={query}>
        {({ items, total }) => (
          <><p className="mb-3 font-semibold">{say("Total")}: {total}</p>
            {items.length > 0 && <DataTable caption={opened.metric.label} rows={items} rowKey={(row) => row.id} columns={[{ label: "Name", hideLabelOnMobile: true, render: (row) => (row.link ? <Link href={row.link} className="font-semibold text-brand hover:underline">{row.title}</Link> : row.title) }, { label: "Detail", render: (row) => say(row.detail) }, { label: "Location", render: (row) => placeOf(row.locationId)?.name ?? "" }, { label: "Time", render: (row) => (row.at ? formatDateTime(row.at, placeOf(row.locationId)?.timezone ?? organization.timezone) : "") }]} />}
          </>
        )}
      </QueryView>
    </Modal>
  );
}
