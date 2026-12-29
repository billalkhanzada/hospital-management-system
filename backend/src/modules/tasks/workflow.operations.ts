import type { AuthContext } from "../../common/auth-context.js";
import { readModulesOff } from "../../common/modules.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type { StepEvent } from "../../generated/prisma/enums.js";
import { createNotification } from "../notifications/notifications.repository.js";

type Step = { title: string; roleId: string; dueMinutes: number; completesOn: StepEvent };
type Tx = Prisma.TransactionClient;

const loadVisit = (tx: Tx, appointmentId: string) =>
  tx.appointment.findUniqueOrThrow({
    where: { id: appointmentId },
    select: {
      id: true, organizationId: true, locationId: true, patientId: true, steps: true, encounter: { select: { id: true, status: true } },
      doctor: { select: { userId: true, user: { select: { status: true, roles: { select: { roleId: true } } } } } },
    },
  });

// Creates the task for one step. Steps that already happened are passed over.
const openStep = async (tx: Tx, auth: AuthContext, appointmentId: string, index: number): Promise<void> => {
  const visit = await loadVisit(tx, appointmentId);
  const step = ((visit.steps ?? []) as Step[])[index];
  if (!step || (await tx.task.count({ where: { appointmentId, stepIndex: index } }))) return;
  if (step.completesOn === "NOTE_SIGNED" && visit.encounter?.status === "SIGNED") return openStep(tx, auth, appointmentId, index + 1);
  const role = await tx.role.findFirst({ where: { id: step.roleId, organizationId: visit.organizationId }, select: { id: true } });
  const { user, userId } = visit.doctor;
  // The doctor of this visit gets the doctor's step. Everyone else picks it from the queue of the role.
  const assignedToId = user.status === "ACTIVE" && user.roles.some((item) => item.roleId === step.roleId) ? userId : null;
  await tx.task.create({
    data: {
      organizationId: visit.organizationId, locationId: visit.locationId, patientId: visit.patientId, appointmentId, encounterId: visit.encounter?.id, stepIndex: index,
      title: step.title, roleId: role?.id, assignedToId, dueAt: new Date(Date.now() + step.dueMinutes * 60_000), createdById: auth.userId,
    },
  });
  if (assignedToId && assignedToId !== auth.userId) await createNotification(tx, assignedToId, "TASK", "Assigned to you", step.title, "/tasks");
};

// Copies the steps of the visit type onto the visit, so later edits do not change it, and opens the first one.
export const startSteps = async (tx: Tx, auth: AuthContext, appointmentId: string): Promise<void> => {
  const { steps, visitType, organization } = await tx.appointment.findUniqueOrThrow({
    where: { id: appointmentId },
    select: { steps: true, organization: { select: { modulesOff: true } }, visitType: { select: { steps: { orderBy: { position: "asc" }, select: { title: true, roleId: true, dueMinutes: true, completesOn: true } } } } },
  });
  if (steps || !visitType?.steps.length || readModulesOff(organization.modulesOff).includes("tasks")) return;
  await tx.appointment.update({ where: { id: appointmentId }, data: { steps: visitType.steps } });
  await openStep(tx, auth, appointmentId, 0);
};

// Opens the next step after a step task was finished or skipped.
export const continueSteps = async (tx: Tx, auth: AuthContext, task: { appointmentId: string | null; stepIndex: number | null }): Promise<void> => {
  if (task.appointmentId && task.stepIndex !== null) await openStep(tx, auth, task.appointmentId, task.stepIndex + 1);
};

// Finishes the open step that waits for this event.
export const finishStepsOn = async (tx: Tx, auth: AuthContext, appointmentId: string, event: StepEvent): Promise<void> => {
  const { steps } = await loadVisit(tx, appointmentId);
  const waiting = await tx.task.findMany({ where: { appointmentId, stepIndex: { not: null }, status: { in: ["OPEN", "IN_PROGRESS"] } }, select: { id: true, appointmentId: true, stepIndex: true } });
  for (const task of waiting.filter((item) => ((steps ?? []) as Step[])[item.stepIndex ?? -1]?.completesOn === event)) {
    await tx.task.update({ where: { id: task.id }, data: { status: "DONE", completedAt: new Date() } });
    await continueSteps(tx, auth, task);
  }
};

// Closes the open steps of a visit that will not happen.
export const stopSteps = async (tx: Tx, appointmentId: string): Promise<void> => {
  await tx.task.updateMany({ where: { appointmentId, stepIndex: { not: null }, status: { in: ["OPEN", "IN_PROGRESS"] } }, data: { status: "CANCELLED" } });
};
