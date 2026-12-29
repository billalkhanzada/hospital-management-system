import type { Tone } from "@/components/ui/badge";
import { getJson, postJson, putJson } from "@/lib/api";
import type { Named, Page, PatientRef, Person } from "@/types/api";

export type TaskStatus = "OPEN" | "IN_PROGRESS" | "DONE" | "CANCELLED";
export type Task = { id: string; type: "TASK" | "FOLLOW_UP"; title: string; description: string | null; priority: string; status: TaskStatus; dueAt: string | null; locationId: string; roleId: string | null; role: Named | null; appointmentId: string | null; encounterId: string | null; issueKey: string | null; assignedToId: string | null; assignedTo: Person | null; createdBy: Person; patient: PatientRef | null; location: Named; _count: { comments: number } };
export type TaskDetail = Task & { comments: { id: string; text: string; createdAt: string; author: Person }[] };
export type TaskInput = { locationId: string; patientId: string; assignedToId: string; roleId?: string | null; type: string; title: string; description: string; priority: string; dueAt: string };

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = { OPEN: "Open", IN_PROGRESS: "In progress", DONE: "Done", CANCELLED: "Cancelled" };
export const TASK_STATUS_TONES: Record<TaskStatus, Tone> = { OPEN: "neutral", IN_PROGRESS: "brand", DONE: "good", CANCELLED: "neutral" };
export const PRIORITY_LABELS = { LOW: "Low", NORMAL: "Normal", HIGH: "High", URGENT: "Urgent" } as const;
export const TASK_TYPE_LABELS = { TASK: "Task", FOLLOW_UP: "Follow-up" } as const;

export const fetchTasks = (params: object, signal?: AbortSignal) => getJson<Page<Task>>("/tasks", params, signal);
export const fetchTask = (id: string) => getJson<TaskDetail>(`/tasks/${id}`);
export const saveTask = async ({ id, ...input }: TaskInput & { id?: string }): Promise<void> => { await (id ? putJson(`/tasks/${id}`, input) : postJson("/tasks", input)); };
export const setTaskStatus = ({ id, status }: { id: string; status: TaskStatus }) => postJson(`/tasks/${id}/status`, { status });
export const claimTask = (id: string) => postJson(`/tasks/${id}/claim`);
export const addComment = ({ id, text }: { id: string; text: string }) => postJson(`/tasks/${id}/comments`, { text });
