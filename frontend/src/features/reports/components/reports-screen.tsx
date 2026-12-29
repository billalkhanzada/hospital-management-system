"use client";
import { useText } from "@/i18n/use-text";
import { useQuery } from "@tanstack/react-query";
import { Download } from "@/components/ui/icons";
import { useState } from "react";
import { FieldMessage } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { controlClass } from "@/components/ui/control";
import { PageHeader, Panel } from "@/components/ui/panel";
import { EmptyState, QueryView } from "@/components/ui/states";
import { Tabs } from "@/components/ui/tabs";
import { KEYS } from "@/constants/query-keys";
import { useActiveLocation, useCurrentUser, usePermissions } from "@/features/auth/hooks";
import { useSave } from "@/hooks/use-save";
import { addDays, localDay } from "@/utils/format";
import { exportReport, fetchReport, REPORTS } from "../service";
import { ReportTable } from "./report-table";

const MAX_DAYS = 366;

export function ReportsScreen() {
  const { say } = useText();
  const { can } = usePermissions();
  const { organization } = useCurrentUser();
  const { locationId, location } = useActiveLocation();
  const today = localDay(new Date(), organization.timezone);
  const reports = REPORTS.filter((item) => can(item.permission));
  const [kind, setKind] = useState("appointments");
  const [period, setPeriod] = useState({ from: addDays(today, -29), to: today });
  const report = reports.find((item) => item.kind === kind) ?? REPORTS[0]!;
  const days = (Date.parse(period.to) - Date.parse(period.from)) / 86_400_000;
  const problem = Number.isNaN(days) ? "Choose both dates" : days < 0 ? "The end date is before the start date" : days > MAX_DAYS ? "Choose one year or less" : null;
  const params = { ...period, locationId };
  const query = useQuery({ queryKey: [KEYS.reports, kind, params], queryFn: ({ signal }) => fetchReport(kind, params, signal), enabled: !problem, placeholderData: undefined });
  const download = useSave({ save: () => exportReport(kind, params), refresh: [], success: "Report downloaded" });
  const periods = [["7 days", 6], ["30 days", 29], ["90 days", 89]] as const;

  return (
    <>
      <PageHeader title="Reports" description={location?.name ?? "All my locations"} actions={<Button variant="secondary" disabled={Boolean(problem)} isLoading={download.isPending} onClick={() => download.mutate()}><Download className="size-4" aria-hidden /> Download CSV</Button>} />
      <div className="mb-5 flex flex-wrap items-end gap-3">
        <label className="text-sm font-semibold">{say("From")}<input type="date" value={period.from} max={period.to} onChange={(event) => setPeriod({ ...period, from: event.target.value })} className={`${controlClass} mt-1.5 block h-10 w-40 font-normal`} /></label>
        <label className="text-sm font-semibold">{say("To")}<input type="date" value={period.to} min={period.from} onChange={(event) => setPeriod({ ...period, to: event.target.value })} className={`${controlClass} mt-1.5 block h-10 w-40 font-normal`} /></label>
        <div className="flex gap-1">{periods.map(([label, back]) => <Button key={label} variant="quiet" onClick={() => setPeriod({ from: addDays(today, -back), to: today })}>{label}</Button>)}</div>
        <FieldMessage>{problem}</FieldMessage>
      </div>
      <Tabs label="Report" tabs={reports.map((item) => ({ id: item.kind, label: item.label }))} active={kind} onChange={setKind}>
        <Panel flush>
          {problem ? <EmptyState title="Choose a valid period" /> : (
            <QueryView query={query} isEmpty={(data) => !data.rows.length} empty={<EmptyState title="Nothing recorded in this period">Try a longer period or another location.</EmptyState>}>
              {(data) => <ReportTable report={data} measure={report.measure} caption={report.label} currency={organization.currency} />}
            </QueryView>
          )}
        </Panel>
      </Tabs>
    </>
  );
}
