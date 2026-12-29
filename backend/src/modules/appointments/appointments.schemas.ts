import * as Yup from "yup";
import { pageFields } from "../../common/pagination.js";
import { AppointmentStatus, AppointmentType } from "../../generated/prisma/enums.js";
import { visitMinutes } from "../visit-types/visit-types.schemas.js";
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
  roomId: optionalId("Room"),
  // Only appointments whose patient asked for another time.
  asked: Yup.boolean().default(false),
  visitTypeId: optionalId("Visit type"),
  order: Yup.string().oneOf(["asc", "desc"]).default("asc"),
});

// Repeats a booking every few weeks at the same local time.
const repeatSchema = Yup.object({ everyWeeks: Yup.number().integer().min(1).max(12).required(), times: Yup.number().integer().min(2, "At least 2 visits").max(26, "At most 26 visits").required() }).nullable().default(undefined).optional();

export const createAppointmentSchema = Yup.object({
  patientId: requiredId("Patient"),
  doctorId: requiredId("Doctor"),
  locationId: requiredId("Location"),
  visitTypeId: optionalId("Visit type"),
  roomId: optionalId("Room"),
  type: choice(AppointmentType, "Type").default("CONSULTATION"),
  startsAt: requiredInstant("Time"),
  duration: visitMinutes,
  reason: optionalText("Reason", 255),
  repeat: repeatSchema,
});

export const updateAppointmentSchema = Yup.object({
  visitTypeId: optionalId("Visit type"),
  roomId: optionalId("Room"),
  reason: optionalText("Reason", 255),
});

export const rescheduleSchema = Yup.object({
  doctorId: requiredId("Doctor"), locationId: requiredId("Location"), startsAt: requiredInstant("Time"), duration: visitMinutes, roomId: optionalId("Room"),
});

export const cancelSchema = Yup.object({ reason: requiredText("Reason", 255), wholeSeries: Yup.boolean().default(false) });

export const appointmentStatusSchema = Yup.object({
  status: Yup.string().oneOf(["CHECKED_IN", "IN_PROGRESS", "COMPLETED", "NO_SHOW"] as const, "Status is not an allowed value").required("Status is required"),
});

export type AppointmentQuery = Yup.InferType<typeof appointmentQuerySchema>;
export type CreateAppointmentInput = Yup.InferType<typeof createAppointmentSchema>;
export type UpdateAppointmentInput = Yup.InferType<typeof updateAppointmentSchema>;
export type RescheduleInput = Yup.InferType<typeof rescheduleSchema>;
export type NextStatus = Yup.InferType<typeof appointmentStatusSchema>["status"];
