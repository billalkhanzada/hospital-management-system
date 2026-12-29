import * as Yup from "yup";
import { pageFields } from "../../common/pagination.js";
import { Gender, Language, MessageChannel, HistoryStatus, HistoryType } from "../../generated/prisma/enums.js";
import { choice, optionalEmail, optionalId, optionalPhone, optionalText, requiredDate, requiredId, requiredPhone, requiredText } from "../../validators/fields.js";

export const patientQuerySchema = Yup.object({
  ...pageFields,
  search: optionalText("Search", 80),
  locationId: optionalId("Location"),
  gender: choice(Gender, "Gender"),
  archived: Yup.boolean().default(false),
});

const isPastDate = (value?: string): boolean => !value || (value <= new Date().toISOString().slice(0, 10) && value >= "1900-01-01");

export const patientSchema = Yup.object({
  locationId: requiredId("Home location"),
  firstName: requiredText("First name", 80),
  lastName: requiredText("Last name", 80),
  dateOfBirth: requiredDate("Date of birth").test("past", "Date of birth must be in the past", isPastDate),
  gender: choice(Gender, "Gender").required("Gender is required"),
  phone: requiredPhone,
  email: optionalEmail,
  address: optionalText("Address", 255),
  city: optionalText("City", 80),
  bloodGroup: Yup.string().nullable().transform((value: string | null) => value || null).oneOf(["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-", null], "Choose a listed blood group"),
  emergencyName: optionalText("Emergency contact name", 120),
  emergencyPhone: optionalPhone,
  emergencyRelation: optionalText("Relationship", 60),
  guardianName: optionalText("Guardian name", 120),
  guardianPhone: optionalPhone,
  guardianRelation: optionalText("Relationship", 60),
  externalId: optionalText("ID in another system", 60),
  notes: optionalText("Notes", 2000),
  messageChannel: choice(MessageChannel, "Contact by").default("EMAIL"),
  language: choice(Language, "Language").default("EN"),
});

export const restrictSchema = Yup.object({ isRestricted: Yup.boolean().required() });
export const emergencySchema = Yup.object({ reason: requiredText("Reason", 500).min(10, "Write at least 10 characters") });

export const archiveSchema = Yup.object({ archived: Yup.boolean().required() });

export const historySchema = Yup.object({
  type: choice(HistoryType, "Type").required("Type is required"),
  title: requiredText("Title", 150),
  detail: optionalText("Detail", 2000),
});

export const historyStatusSchema = Yup.object({ status: choice(HistoryStatus, "Status").required("Status is required") });

export type PatientQuery = Yup.InferType<typeof patientQuerySchema>;
export type PatientInput = Yup.InferType<typeof patientSchema>;
export type HistoryInput = Yup.InferType<typeof historySchema>;
