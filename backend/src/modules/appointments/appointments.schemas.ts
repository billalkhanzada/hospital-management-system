import * as Yup from "yup";
import { pageFields } from "../../common/pagination.js";
import { AppointmentMode, AppointmentStatus, AppointmentType } from "../../generated/prisma/enums.js";
import { choice, optionalDate, optionalId, optionalText, requiredId, requiredInstant, requiredText } from "../../validators/fields.js";

const statuses = Object.values(AppointmentStatus);
// Accepts "SCHEDULED,CHECKED_IN" in the query string.
const statusList = Yup.array().of(Yup.string<AppointmentStatus>().oneOf(statuses, "Status is not an allowed value").required())
  .transform((_value, original: unknown) => (typeof original === "string" && original ? original.split(",") : original || undefined));

export const appointmentQuerySchema = Yup.object({
  ...pageFields,
  // The calendar loads a full week at once.
  pageSize: Yup.number().integer().min(1).max(500).default(20),
  from: optionalDate("From date"),
  to: optionalDate("To date"),
  status: statusList,
  locationId: optionalId("Location"),
  doctorId: optionalId("Doctor"),
  patientId: optionalId("Patient"),
  order: Yup.string().oneOf(["asc", "desc"]).default("asc"),
});

const duration = Yup.number().integer().oneOf([10, 15, 20, 30, 45, 60, 90, 120], "Choose a listed length").required("Length is required");

export const createAppointmentSchema = Yup.object({
  patientId: requiredId("Patient"),
  doctorId: requiredId("Doctor"),
  locationId: requiredId("Location"),
  type: choice(AppointmentType, "Type").required("Type is required"),
  startsAt: requiredInstant("Time"),
  duration,
  reason: optionalText("Reason", 255),
  mode: choice(AppointmentMode, "Visit type").default("IN_PERSON"),
});

export const updateAppointmentSchema = Yup.object({
  type: choice(AppointmentType, "Type").required("Type is required"),
  reason: optionalText("Reason", 255),
});

export const rescheduleSchema = Yup.object({
  doctorId: requiredId("Doctor"), locationId: requiredId("Location"), startsAt: requiredInstant("Time"), duration,
});

export const cancelSchema = Yup.object({ reason: requiredText("Reason", 255) });

export const appointmentStatusSchema = Yup.object({
  status: Yup.string().oneOf(["CHECKED_IN", "IN_PROGRESS", "COMPLETED", "NO_SHOW"] as const, "Status is not an allowed value").required("Status is required"),
});

export type AppointmentQuery = Yup.InferType<typeof appointmentQuerySchema>;
export type CreateAppointmentInput = Yup.InferType<typeof createAppointmentSchema>;
export type UpdateAppointmentInput = Yup.InferType<typeof updateAppointmentSchema>;
export type RescheduleInput = Yup.InferType<typeof rescheduleSchema>;
export type NextStatus = Yup.InferType<typeof appointmentStatusSchema>["status"];
