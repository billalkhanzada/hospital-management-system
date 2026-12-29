import { locationScope, type AuthContext } from "../../common/auth-context.js";
import { writeAudit } from "../../common/audit.js";
import { conflict, invalid, notFound } from "../../common/errors.js";
import { toPage, toSkipTake } from "../../common/pagination.js";
import { inTransaction, prisma } from "../../database/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type { TaskStatus } from "../../generated/prisma/enums.js";
import { getActiveLocation } from "../locations/locations.operations.js";
import { createNotification } from "../notifications/notifications.repository.js";
import { getPatient } from "../patients/patients.operations.js";
import { checkVisit } from "../billing-checks/check-visit.js";
import { continueSteps } from "./workflow.operations.js";
import type { TaskInput, TaskQuery } from "./tasks.schemas.js";

const person = { select: { id: true, firstName: true, lastName: true } } as const;
const include = {
  assignedTo: person, createdBy: person, role: { select: { id: true, name: true } }, patient: { select: { id: true, firstName: true, lastName: true, patientNumber: true } },
  location: { select: { id: true, name: true } }, _count: { select: { comments: true } },
} as const satisfies Prisma.TaskInclude;

const OPEN: TaskStatus[] = ["OPEN", "IN_PROGRESS"];

// Tasks that wait for anyone in one of the user's roles.
const inMyQueue = (auth: AuthContext): Prisma.TaskWhereInput => ({ assignedToId: null, roleId: { in: auth.roleIds } });

const taskScope = (auth: AuthContext, locationId?: string | null): Prisma.TaskWhereInput => ({ organizationId: auth.organizationId, locationId: locationScope(auth, locationId) });

// Finds one page of tasks, soonest due first.
export const listTasks = async (auth: AuthContext, query: TaskQuery) => {
  const where: Prisma.TaskWhereInput = {
    ...taskScope(auth, query.locationId), type: query.type, priority: query.priority, patientId: query.patientId ?? undefined,
    status: query.status ?? (query.openOnly || query.late ? { in: OPEN } : undefined), appointmentId: query.appointmentId ?? undefined, dueAt: query.late ? { lt: new Date() } : undefined,
    ...(query.queue ? inMyQueue(auth) : query.mine ? { OR: [{ assignedToId: auth.userId }, inMyQueue(auth)] } : {}),
  };
  const [items, total] = await Promise.all([
    prisma.task.findMany({ where, include, orderBy: [{ status: "asc" }, { dueAt: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }], ...toSkipTake(query) }),
    prisma.task.count({ where }),
  ]);
  return toPage(items, total, query);
};

export const getTask = async (auth: AuthContext, id: string) => {
  const task = await prisma.task.findFirst({ where: { id, ...taskScope(auth) }, include: { ...include, comments: { include: { author: person }, orderBy: { createdAt: "asc" } } } });
  if (!task) throw notFound("Task");
  return task;
};

// Checks that linked people belong to the clinic and location.
const assertLinks = async (auth: AuthContext, input: TaskInput): Promise<void> => {
  await getActiveLocation(auth, input.locationId);
  if (input.patientId) await getPatient(auth, input.patientId);
  if (input.roleId && !(await prisma.role.count({ where: { id: input.roleId, organizationId: auth.organizationId } }))) throw invalid("Choose a listed role.", { roleId: "Choose a listed role" });
  if (!input.assignedToId) return;
  const assignee = await prisma.user.count({
    where: {
      id: input.assignedToId, organizationId: auth.organizationId, status: "ACTIVE",
      OR: [{ locations: { some: { locationId: input.locationId } } }, { roles: { some: { role: { permissions: { some: { permissionKey: "locations.all" } } } } } }],
    },
  });
  if (!assignee) throw invalid("Choose someone who works at this location.", { assignedToId: "This person does not work at this location" });
};

const notifyAssignee = async (tx: Prisma.TransactionClient, auth: AuthContext, input: TaskInput): Promise<void> => {
  if (!input.assignedToId || input.assignedToId === auth.userId) return;
  await createNotification(tx, input.assignedToId, input.type === "FOLLOW_UP" ? "FOLLOW_UP" : "TASK", "Assigned to you", input.title, "/tasks");
};

export const createTask = async (auth: AuthContext, input: TaskInput) => {
  await assertLinks(auth, input);
  return inTransaction(async (tx) => {
    const task = await tx.task.create({ data: { ...input, organizationId: auth.organizationId, createdById: auth.userId }, select: { id: true } });
    await notifyAssignee(tx, auth, input);
    await writeAudit(tx, auth, "task.created", "Task", task.id);
    return task;
  });
};

// Updates a task. A new due date allows a new reminder.
export const updateTask = async (auth: AuthContext, id: string, input: TaskInput): Promise<void> => {
  const current = await getTask(auth, id);
  await assertLinks(auth, input);
  const dueChanged = current.dueAt?.getTime() !== input.dueAt?.getTime();
  await inTransaction(async (tx) => {
    await tx.task.update({ where: { id }, data: { ...input, reminderSentAt: dueChanged ? null : undefined } });
    if (current.assignedToId !== input.assignedToId) await notifyAssignee(tx, auth, input);
    await writeAudit(tx, auth, "task.updated", "Task", id);
  });
};

// Changes the status. Finishing a visit step opens the next one for the right role.
export const setTaskStatus = async (auth: AuthContext, id: string, status: TaskStatus): Promise<void> => {
  await getTask(auth, id);
  await inTransaction(async (tx) => {
    const isClosing = status === "DONE" || status === "CANCELLED";
    const task = await tx.task.update({ where: { id }, data: { status, completedAt: status === "DONE" ? new Date() : null }, select: { appointmentId: true, stepIndex: true, encounterId: true, issueKey: true } });
    if (isClosing) await continueSteps(tx, auth, task);
    if (task.issueKey && task.encounterId) await checkVisit(tx, auth, task.encounterId);
    await writeAudit(tx, auth, "task.status_changed", "Task", id, { status });
  });
};

// Takes a task from the queue. Only the first person gets it.
export const claimTask = async (auth: AuthContext, id: string): Promise<void> => {
  await getTask(auth, id);
  const claimed = await prisma.task.updateMany({ where: { id, assignedToId: null, status: { in: OPEN } }, data: { assignedToId: auth.userId, status: "IN_PROGRESS" } });
  if (!claimed.count) throw conflict("Someone else already took this task.");
  await writeAudit(prisma, auth, "task.claimed", "Task", id);
};

export const addComment = async (auth: AuthContext, id: string, text: string) => {
  await getTask(auth, id);
  return prisma.taskComment.create({ data: { taskId: id, authorId: auth.userId, text }, select: { id: true } });
};
