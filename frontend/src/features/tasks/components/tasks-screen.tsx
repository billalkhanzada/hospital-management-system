"use client";
import { useText } from "@/i18n/use-text";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Pagination } from "@/components/ui/pagination";
import { PageHeader, Panel } from "@/components/ui/panel";
import { Select } from "@/components/ui/select";
import { EmptyState, QueryView } from "@/components/ui/states";
import { toOptions } from "@/constants/labels";
import { KEYS } from "@/constants/query-keys";
import { useActiveLocation, useCurrentUser, usePermissions } from "@/features/auth/hooks";
import { useFilters } from "@/hooks/use-filters";
import { useNow } from "@/hooks/use-now";
import { formatDateTime, fullName } from "@/utils/format";
import { fetchTasks, PRIORITY_LABELS, TASK_STATUS_LABELS, TASK_STATUS_TONES, TASK_TYPE_LABELS, type Task } from "../service";
import { TaskDialog } from "./task-dialog";
import { TaskFormDialog } from "./task-form";

const STATUS_OPTIONS = [{ value: "", label: "Open tasks" }, { value: "LATE", label: "Late tasks" }, { value: "DONE", label: "Done" }, { value: "CANCELLED", label: "Cancelled" }, { value: "ALL", label: "All tasks" }];

export function TasksScreen() {
  const { say } = useText();
  const { can } = usePermissions();
  const { timezone } = useCurrentUser().organization;
  const { locationId } = useActiveLocation();
  const now = useNow();
  const [openId, setOpenId] = useState<string | null>(useSearchParams().get("open"));
  const [isAdding, setIsAdding] = useState(false);
  const { filters, setFilter, setPage } = useFilters({ view: "", type: "", priority: "", owner: "" });
  const { view, owner, ...rest } = filters;
  const params = { ...rest, locationId, mine: owner === "mine", queue: owner === "queue", late: view === "LATE", openOnly: view === "", status: view === "ALL" || view === "LATE" ? "" : view };
  const query = useQuery({ queryKey: [KEYS.tasks, params], queryFn: ({ signal }) => fetchTasks(params, signal) });
  const isLate = (task: Task): boolean => Boolean(task.dueAt && Date.parse(task.dueAt) < now && (task.status === "OPEN" || task.status === "IN_PROGRESS"));
  const columns: Column<Task>[] = [
    { label: "Task", hideLabelOnMobile: true, render: (row) => <button type="button" onClick={() => setOpenId(row.id)} className="rounded text-start font-semibold text-brand hover:underline">{row.title}</button> },
    { label: "Due", render: (row) => (row.dueAt ? <span className={isLate(row) ? "font-semibold text-bad" : ""}>{isLate(row) && "Late, "}{formatDateTime(row.dueAt, timezone)}</span> : <span className="text-ink-faint">{say("No date")}</span>) },
    { label: "Assigned to", render: (row) => (row.assignedTo ? fullName(row.assignedTo) : <span className="text-ink-faint">{row.role?.name ?? say("Nobody yet")}</span>) }, { label: "Location", render: (row) => row.location.name }, { label: "Patient", render: (row) => (row.patient ? fullName(row.patient) : "") },
    { label: "Priority", render: (row) => <Badge tone={row.priority === "URGENT" ? "bad" : row.priority === "HIGH" ? "warn" : "neutral"}>{PRIORITY_LABELS[row.priority as keyof typeof PRIORITY_LABELS]}</Badge> }, { label: "Status", render: (row) => <Badge tone={TASK_STATUS_TONES[row.status]}>{TASK_STATUS_LABELS[row.status]}</Badge> },
  ];
  return (
    <>
      <PageHeader title="Tasks and follow-ups" actions={can("tasks.manage") && <Button onClick={() => setIsAdding(true)}>New task</Button>} />
      <div className="mb-4 grid grid-cols-2 gap-2 sm:flex">
        <Select aria-label="Status" value={view} onChange={(event) => setFilter({ view: event.target.value })} options={STATUS_OPTIONS} className="sm:w-40" />
        <Select aria-label="Owner" value={owner} onChange={(event) => setFilter({ owner: event.target.value })} options={[{ value: "mine", label: "My tasks" }, { value: "queue", label: "Waiting for my role" }]} placeholder="Everyone" className="sm:w-44" />
        <Select aria-label="Type" value={filters.type} onChange={(event) => setFilter({ type: event.target.value })} options={toOptions(TASK_TYPE_LABELS)} placeholder="Any type" className="sm:w-36" />
        <Select aria-label="Priority" value={filters.priority} onChange={(event) => setFilter({ priority: event.target.value })} options={toOptions(PRIORITY_LABELS)} placeholder="Any priority" className="sm:w-40" />
      </div>
      <Panel flush><QueryView query={query} isEmpty={(data) => !data.items.length} empty={<EmptyState title="Nothing to do here">New tasks and patient follow-ups appear in this list.</EmptyState>}>{(data) => <><DataTable caption="Tasks" rows={data.items} columns={columns} rowKey={(row) => row.id} /><Pagination data={data} onPage={setPage} /></>}</QueryView></Panel>
      {openId && <TaskDialog id={openId} onClose={() => setOpenId(null)} />}
      {isAdding && <TaskFormDialog onClose={() => setIsAdding(false)} />}
    </>
  );
}
