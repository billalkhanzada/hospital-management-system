import * as Yup from "yup";
import { pageFields } from "../../common/pagination.js";
import { TaskPriority, TaskStatus, TaskType } from "../../generated/prisma/enums.js";
import { choice, optionalId, optionalText, requiredId, requiredText } from "../../validators/fields.js";

export const taskQuerySchema = Yup.object({
  ...pageFields,
  status: choice(TaskStatus, "Status"),
  type: choice(TaskType, "Type"),
  priority: choice(TaskPriority, "Priority"),
  locationId: optionalId("Location"),
  patientId: optionalId("Patient"),
  appointmentId: optionalId("Appointment"),
  // My tasks include the unclaimed ones of my roles.
  queue: Yup.boolean().default(false),
  late: Yup.boolean().default(false),
  mine: Yup.boolean().default(false),
  openOnly: Yup.boolean().default(false),
});

export const taskSchema = Yup.object({
  locationId: requiredId("Location"),
  patientId: optionalId("Patient"),
  assignedToId: optionalId("Assignee"),
  roleId: optionalId("Role"),
  type: choice(TaskType, "Type").required("Type is required"),
  title: requiredText("Title", 150),
  description: optionalText("Description", 5000),
  priority: choice(TaskPriority, "Priority").required("Priority is required"),
  dueAt: Yup.date().transform((value: Date, original: unknown) => (original === "" ? null : value)).typeError("Due date must be valid").nullable(),
});

export const taskStatusSchema = Yup.object({ status: choice(TaskStatus, "Status").required("Status is required") });
export const commentSchema = Yup.object({ text: requiredText("Comment", 2000) });

export type TaskQuery = Yup.InferType<typeof taskQuerySchema>;
export type TaskInput = Yup.InferType<typeof taskSchema>;
