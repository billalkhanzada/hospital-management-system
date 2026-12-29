import * as Yup from "yup";
import { StepEvent } from "../../generated/prisma/enums.js";
import { choice, idList, optionalId, requiredDate, requiredId, requiredNumber, requiredText } from "../../validators/fields.js";

export const visitMinutes = requiredNumber("Length", 5, 480).integer().test("step", "Use steps of 5 minutes", (value) => value % 5 === 0);

export const visitTypeSchema = Yup.object({
  name: requiredText("Name", 80),
  minutes: visitMinutes,
  needsRoom: Yup.boolean().default(false),
  needsAuthorization: Yup.boolean().default(false),
  isActive: Yup.boolean().default(true),
  // An empty list means every doctor.
  doctorIds: idList("Doctors").default([]),
  formIds: idList("Forms").default([]),
  steps: Yup.array().of(Yup.object({
    title: requiredText("Step", 120),
    roleId: requiredId("Role"),
    dueMinutes: requiredNumber("Time limit", 5, 43_200).integer(),
    completesOn: choice(StepEvent, "Finish rule").default("MANUAL"),
  })).max(20).default([]),
});

export const roomSchema = Yup.object({ locationId: requiredId("Location"), name: requiredText("Name", 80), isActive: Yup.boolean().default(true) });

export const nextOpeningsSchema = Yup.object({
  visitTypeId: requiredId("Visit type"),
  doctorId: optionalId("Doctor"),
  locationId: optionalId("Location"),
  from: requiredDate("From date"),
});

export type VisitTypeInput = Yup.InferType<typeof visitTypeSchema>;
export type RoomInput = Yup.InferType<typeof roomSchema>;
export type NextOpeningsQuery = Yup.InferType<typeof nextOpeningsSchema>;
