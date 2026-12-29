"use client";
import { useText } from "@/i18n/use-text";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import * as Yup from "yup";
import { AppForm } from "@/components/forms/app-form";
import { FormActions, TextareaField } from "@/components/forms/fields";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Facts } from "@/components/ui/panel";
import { QueryView } from "@/components/ui/states";
import { KEYS } from "@/constants/query-keys";
import { useCurrentUser, usePermissions } from "@/features/auth/hooks";
import { useSave } from "@/hooks/use-save";
import { formatDateTime, fullName } from "@/utils/format";
import { required } from "@/utils/validation";
import { addComment, claimTask, fetchTask, PRIORITY_LABELS, setTaskStatus, TASK_STATUS_LABELS, TASK_STATUS_TONES, type TaskDetail, type TaskStatus } from "../service";
import { TaskFormDialog } from "./task-form";

const NEXT_STEPS: Record<TaskStatus, { status: TaskStatus; label: string }[]> = {
  OPEN: [{ status: "DONE", label: "Mark done" }, { status: "IN_PROGRESS", label: "Start" }, { status: "CANCELLED", label: "Cancel task" }], IN_PROGRESS: [{ status: "DONE", label: "Mark done" }, { status: "CANCELLED", label: "Cancel task" }], DONE: [{ status: "OPEN", label: "Reopen" }], CANCELLED: [{ status: "OPEN", label: "Reopen" }],
};

export function TaskDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const [isEditing, setIsEditing] = useState(false);
  const query = useQuery({ queryKey: [KEYS.tasks, "detail", id], queryFn: () => fetchTask(id), placeholderData: undefined });
  if (isEditing && query.data) return <TaskFormDialog task={query.data} onClose={() => setIsEditing(false)} />;
  return <Modal title="Task" onClose={onClose}><QueryView query={query}>{(task) => <Details task={task} onEdit={() => setIsEditing(true)} />}</QueryView></Modal>;
}

function Details({ task, onEdit }: { task: TaskDetail; onEdit: () => void }) {
  const { say } = useText();
  const { can } = usePermissions();
  const { timezone } = useCurrentUser().organization;
  const setStatus = useSave({ save: setTaskStatus, refresh: [KEYS.tasks], success: "Task updated" });
  const claim = useSave({ save: claimTask, refresh: [KEYS.tasks], success: "The task is yours now" });
  const isWaiting = !task.assignedTo && (task.status === "OPEN" || task.status === "IN_PROGRESS");
  const comment = useSave({ save: addComment, refresh: [KEYS.tasks], success: "Comment added", showError: false });
  return (
    <>
      <div className="mb-4 flex items-start justify-between gap-3"><h3 className="text-xl font-bold">{task.title}</h3><Badge tone={TASK_STATUS_TONES[task.status]}>{TASK_STATUS_LABELS[task.status]}</Badge></div>
      {task.description && <p className="mb-5 whitespace-pre-line">{task.description}</p>}
      <Facts items={[
        ["Assigned to", task.assignedTo ? fullName(task.assignedTo) : task.role ? `Anyone with the role ${task.role.name}` : "Nobody yet"], ["Due", task.dueAt ? formatDateTime(task.dueAt, timezone) : "No due date"], ["Priority", PRIORITY_LABELS[task.priority as keyof typeof PRIORITY_LABELS]], ["Location", task.location.name],
        ["Patient", task.patient ? <Link key="patient" href={`/patients/${task.patient.id}`} className="font-semibold text-brand hover:underline">{fullName(task.patient)}</Link> : "Not linked"], ["Created by", fullName(task.createdBy)],
      ]} />
      {can("tasks.manage") && <div className="mt-5 flex flex-wrap gap-2">{isWaiting && <Button isLoading={claim.isPending} onClick={() => claim.mutate(task.id)}>Take this task</Button>}{NEXT_STEPS[task.status].map((step, index) => <Button key={step.status} variant={index || isWaiting ? "secondary" : "primary"} disabled={setStatus.isPending} onClick={() => setStatus.mutate({ id: task.id, status: step.status })}>{step.label}</Button>)}<Button variant="quiet" onClick={onEdit}>Edit</Button>{task.issueKey && task.encounterId && <ButtonLink variant="secondary" href={can("coding.view") ? `/billing/checks?open=${task.encounterId}` : `/encounters/${task.encounterId}`}>Open visit</ButtonLink>}</div>}
      <h4 className="mt-6 border-t border-line pt-5 font-bold">{say("Comments")}</h4>
      {task.comments.length ? <ul className="mt-3 space-y-3">{task.comments.map((item) => <li key={item.id}><p className="text-sm text-ink-soft"><span className="font-semibold text-ink">{fullName(item.author)}</span> {formatDateTime(item.createdAt, timezone)}</p><p className="whitespace-pre-line">{item.text}</p></li>)}</ul> : <p className="mt-2 text-ink-soft">{say("No comments yet.")}</p>}
      {can("tasks.manage") && (
        <AppForm className="mt-4" initialValues={{ text: "" }} schema={Yup.object({ text: required("Comment", 2000) })} onSubmit={async ({ text }, helpers) => { await comment.mutateAsync({ id: task.id, text }); helpers.resetForm(); }}>
          {(form) => <><TextareaField name="text" label="Add a comment" rows={2} /><FormActions><Button type="submit" variant="secondary" isLoading={form.isSubmitting}>Add comment</Button></FormActions></>}
        </AppForm>
      )}
    </>
  );
}
