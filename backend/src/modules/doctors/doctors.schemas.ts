import * as Yup from "yup";
import { pageFields } from "../../common/pagination.js";
import { Specialty } from "../../generated/prisma/enums.js";
import { choice, optionalId, optionalText, requiredDate, requiredId } from "../../validators/fields.js";

export const doctorQuerySchema = Yup.object({
  ...pageFields,
  search: optionalText("Search", 80),
  specialty: choice(Specialty, "Specialty"),
  locationId: optionalId("Location"),
  activeOnly: Yup.boolean().default(false),
});

const minute = Yup.number().integer().min(0).max(1440).required("Time is required");

type Shift = { weekday: number; startsAt: number; endsAt: number };

// A doctor cannot be in two places, so shifts on one day must not overlap.
const hasNoOverlap = (shifts?: Shift[] | null): boolean =>
  (shifts ?? []).every((a, index) => (shifts ?? []).every((b, other) =>
    index === other || a.weekday !== b.weekday || a.endsAt <= b.startsAt || b.endsAt <= a.startsAt));

export const scheduleSchema = Yup.object({
  shifts: Yup.array().of(Yup.object({
    locationId: requiredId("Location"),
    weekday: Yup.number().integer().min(0).max(6).required(),
    startsAt: minute,
    endsAt: minute.moreThan(Yup.ref("startsAt"), "End time must be after start time"),
  })).max(60).required().test("overlap", "Shifts on the same day cannot overlap", (rows) => hasNoOverlap(rows as Shift[])),
});

export const timeOffSchema = Yup.object({
  startsOn: requiredDate("First day"),
  endsOn: requiredDate("Last day").test("order", "Last day must not be before the first day", (value, context) => value >= (context.parent.startsOn ?? "")),
  reason: optionalText("Reason", 190),
});

export const availabilitySchema = Yup.object({
  locationId: requiredId("Location"),
  date: requiredDate("Date"),
  duration: Yup.number().integer().min(5).max(480),
  visitTypeId: optionalId("Visit type"),
  appointmentId: optionalId("Appointment"),
});

export type DoctorQuery = Yup.InferType<typeof doctorQuerySchema>;
export type ScheduleInput = Yup.InferType<typeof scheduleSchema>;
export type TimeOffInput = Yup.InferType<typeof timeOffSchema>;
export type AvailabilityQuery = Yup.InferType<typeof availabilitySchema>;
