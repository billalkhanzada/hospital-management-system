"use client";
import { useQuery } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Pagination } from "@/components/ui/pagination";
import { PageHeader, Panel } from "@/components/ui/panel";
import { SearchField } from "@/components/ui/search-field";
import { EmptyState, QueryView } from "@/components/ui/states";
import { Tabs } from "@/components/ui/tabs";
import { KEYS } from "@/constants/query-keys";
import { useActiveLocation, useCurrentUser, usePermissions } from "@/features/auth/hooks";
import { useSave } from "@/hooks/use-save";
import { useText } from "@/i18n/use-text";
import { toApiError } from "@/lib/api";
import { toast } from "@/stores/toast-store";
import { formatDateTime, fullName } from "@/utils/format";
import { CHECK_LABELS, CHECK_TONES, exportVisits, fetchChecks, fetchExports, isRepeatWarning, type Check, type CheckStatus } from "../service";
import { CheckDialog } from "./check-dialog";

type View = CheckStatus | "CHANGED" | "HISTORY";
const VIEWS: { id: View; label: string }[] = [{ id: "NEEDS_FIX", label: "Needs fixing" }, { id: "READY", label: "Ready" }, { id: "ON_HOLD", label: "On hold" }, { id: "EXPORTED", label: "Exported" }, { id: "CHANGED", label: "Changed after export" }, { id: "HISTORY", label: "Export history" }];

// Every visit is checked before billing. Ready ones leave as a file.
export function BillingChecksScreen() {
  const router = useRouter();
  const linkedId = useSearchParams().get("open");
  const [view, setView] = useState<View>("NEEDS_FIX");
  const [openId, setOpenId] = useState<string | null>(linkedId);
  const close = (): void => { setOpenId(null); if (linkedId) router.replace("/billing/checks"); };
  return (
    <>
      <PageHeader title="Billing check" description="Visits are checked for insurance, codes, signature and approval before they are billed." />
      <Tabs label="Billing check" tabs={VIEWS} active={view} onChange={setView}>{view === "HISTORY" ? <ExportHistory /> : <CheckList key={view} view={view} onOpen={setOpenId} />}</Tabs>
      {openId && <CheckDialog id={openId} onClose={close} />}
    </>
  );
}

function CheckList({ view, onOpen }: { view: Exclude<View, "HISTORY">; onOpen: (id: string) => void }) {
  const { say } = useText();
  const { can } = usePermissions();
  const { locationId } = useActiveLocation();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [chosen, setChosen] = useState<string[]>([]);
  const [repeatText, setRepeatText] = useState<string | null>(null);
  const params = { locationId, search, page, ...(view === "CHANGED" ? { changed: true } : { status: view }) };
  const query = useQuery({ queryKey: [KEYS.billingChecks, params], queryFn: ({ signal }) => fetchChecks(params, signal) });
  const send = useSave({ save: exportVisits, refresh: [KEYS.billingChecks], success: "File downloaded", showError: false });
  const canExport = can("coding.manage") && (view === "READY" || view === "EXPORTED");
  const run = (allowRepeat: boolean): void => send.mutate({ encounterIds: chosen, allowRepeat }, {
    onSuccess: () => { setChosen([]); setRepeatText(null); },
    onError: (error) => { if (isRepeatWarning(error)) setRepeatText(toApiError(error).message); else toast.error(toApiError(error).message); },
  });
  const toggle = (id: string): void => setChosen((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  const columns: Column<Check>[] = [
    ...(canExport ? [{ label: "Choose", render: (row: Check) => <input type="checkbox" aria-label={`Choose ${fullName(row.visit.patient)}`} checked={chosen.includes(row.encounterId)} onChange={() => toggle(row.encounterId)} className="size-4.5 accent-brand" /> }] : []),
    { label: "Patient", hideLabelOnMobile: true, render: (row) => <button type="button" onClick={() => onOpen(row.encounterId)} className="rounded text-start font-semibold text-brand hover:underline">{fullName(row.visit.patient)}</button> },
    { label: "Visit", render: (row) => formatDateTime(row.visit.startedAt, row.visit.location.timezone) }, { label: "Doctor", render: (row) => `Dr. ${fullName(row.visit.doctor)}` }, { label: "Location", render: (row) => row.visit.location.name },
    { label: "What is missing", render: (row) => (row.holdReason ?? (row.issues.length ? <span>{row.issues.map((issue) => say(issue.text)).join(" ")}</span> : "")) }, { label: "Status", render: (row) => <Badge tone={CHECK_TONES[row.status]}>{CHECK_LABELS[row.status]}</Badge> },
  ];
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <SearchField label="Search by patient" onSearch={(value) => { setSearch(value); setPage(1); }} className="w-full sm:w-72" />
        {canExport && <><Button variant="secondary" disabled={!query.data?.items.length} onClick={() => setChosen(query.data?.items.map((row) => row.encounterId) ?? [])}>Choose all on this page</Button><Button disabled={!chosen.length} isLoading={send.isPending} onClick={() => run(false)}>{chosen.length ? `${say("Export visits:")} ${chosen.length}` : "Export visits"}</Button></>}
      </div>
      <Panel flush><QueryView query={query} isEmpty={(data) => !data.items.length} empty={<EmptyState title="No visits here" />}>{(data) => <><DataTable caption="Visits" rows={data.items} columns={columns} rowKey={(row) => row.encounterId} /><Pagination data={data} onPage={setPage} /></>}</QueryView></Panel>
      {repeatText && <ConfirmDialog title="Export these visits again?" confirmLabel="Export again" isDanger isLoading={send.isPending} onClose={() => setRepeatText(null)} onConfirm={() => run(true)}>{repeatText}</ConfirmDialog>}
    </>
  );
}

function ExportHistory() {
  const { timezone } = useCurrentUser().organization;
  const query = useQuery({ queryKey: [KEYS.billingChecks, "exports"], queryFn: fetchExports });
  return (
    <Panel flush>
      <QueryView query={query} isEmpty={(rows) => !rows.length} empty={<EmptyState title="Nothing exported yet" />}>
        {(rows) => <DataTable caption="Export history" rows={rows} rowKey={(row) => row.id} columns={[{ label: "Time", hideLabelOnMobile: true, render: (row) => formatDateTime(row.createdAt, timezone) }, { label: "Person", render: (row) => row.createdByName }, { label: "Visits", render: (row) => String(row.visitCount) }, { label: "Exported before", render: (row) => String(row.repeatCount) }]} />}
      </QueryView>
    </Panel>
  );
}
