import * as Yup from "yup";
import { pageFields } from "../../common/pagination.js";
import { DiagnosisType, EncounterStatus, PrescriptionStatus } from "../../generated/prisma/enums.js";
import { choice, optionalDate, optionalId, optionalText, requiredId, requiredText } from "../../validators/fields.js";

export const encounterQuerySchema = Yup.object({
  ...pageFields,
  status: choice(EncounterStatus, "Status"),
  patientId: optionalId("Patient"),
  doctorId: optionalId("Doctor"),
  locationId: optionalId("Location"),
  search: optionalText("Search", 80),
});

// A visit starts from an appointment, or as a walk-in with the three ids.
const walkInId = (label: string) => optionalId(label).when("appointmentId", {
  is: (value: unknown) => !value, then: (schema) => schema.required(`${label} is required`),
});

export const createEncounterSchema = Yup.object({
  appointmentId: optionalId("Appointment"),
  patientId: walkInId("Patient"),
  doctorId: walkInId("Doctor"),
  locationId: walkInId("Location"),
  chiefComplaint: requiredText("Main complaint", 255),
});

export const updateEncounterSchema = Yup.object({
  version: Yup.number().integer().min(1).required("Version is required"),
  chiefComplaint: requiredText("Main complaint", 255),
  symptoms: optionalText("Symptoms", 10_000),
  notes: optionalText("Notes", 20_000),
  followUpOn: optionalDate("Follow-up date"),
});

const vital = (label: string, min: number, max: number) =>
  Yup.number().transform((value: number, original: unknown) => (original === "" || original === null ? null : value))
    .typeError(`${label} must be a number`).min(min, `${label} must be ${min} to ${max}`).max(max, `${label} must be ${min} to ${max}`).nullable().default(null);

export const vitalsSchema = Yup.object({
  systolic: vital("Systolic pressure", 40, 300).integer(),
  diastolic: vital("Diastolic pressure", 20, 200).integer(),
  heartRate: vital("Heart rate", 20, 300).integer(),
  respiratoryRate: vital("Respiratory rate", 4, 100).integer(),
  temperatureC: vital("Temperature", 25, 45),
  oxygenSaturation: vital("Oxygen saturation", 30, 100).integer(),
  weightKg: vital("Weight", 0.3, 500),
  heightCm: vital("Height", 20, 260),
}).test("any", "Enter at least one measurement", (value) => Object.values(value).some((item) => item !== null));

export const diagnosisSchema = Yup.object({
  code: optionalText("Code", 20),
  description: requiredText("Diagnosis", 255),
  type: choice(DiagnosisType, "Type").required("Type is required"),
});

export const treatmentPlanSchema = Yup.object({
  title: requiredText("Title", 150),
  detail: requiredText("Plan", 5000),
  sessionsPlanned: Yup.number().transform((value: number, original: unknown) => (original === "" ? null : value)).integer().min(1).max(200).nullable(),
});

export const prescriptionSchema = Yup.object({
  notes: optionalText("Notes", 2000),
  overrideReason: optionalText("Reason", 255),
  items: Yup.array().of(Yup.object({
    medicineId: optionalId("Medicine"),
    medicine: requiredText("Medicine", 150),
    dosage: requiredText("Dosage", 80),
    frequency: requiredText("Frequency", 80),
    durationDays: Yup.number().typeError("Enter a number of days").integer().min(1, "At least 1 day").max(365, "At most 365 days").required("Days are required"),
    instructions: optionalText("Instructions", 255),
  })).min(1, "Add at least one medicine").max(30).required(),
});

export const safetySchema = Yup.object({ items: Yup.array().of(Yup.object({ medicineId: optionalId("Medicine"), medicine: requiredText("Medicine", 150) })).max(30).required() });

export const prescriptionQuerySchema = Yup.object({
  ...pageFields, status: choice(PrescriptionStatus, "Status"), patientId: optionalId("Patient"), locationId: optionalId("Location"), search: optionalText("Search", 80),
});

export const reasonSchema = Yup.object({ reason: requiredText("Reason", 255) });
export const addendumSchema = Yup.object({ text: requiredText("Addendum", 5000) });
// Answers are checked later against the stored form, so their keys must survive here.
const plainObject = Yup.mixed<object>((value): value is object => typeof value === "object" && value !== null && !Array.isArray(value));

export const submissionSchema = Yup.object({ formId: requiredId("Form"), answers: plainObject.required("Answers are required") });

export type EncounterQuery = Yup.InferType<typeof encounterQuerySchema>;
export type CreateEncounterInput = Yup.InferType<typeof createEncounterSchema>;
export type UpdateEncounterInput = Yup.InferType<typeof updateEncounterSchema>;
export type VitalsInput = Yup.InferType<typeof vitalsSchema>;
export type DiagnosisInput = Yup.InferType<typeof diagnosisSchema>;
export type TreatmentPlanInput = Yup.InferType<typeof treatmentPlanSchema>;
export type PrescriptionInput = Yup.InferType<typeof prescriptionSchema>;
export type SafetyInput = Yup.InferType<typeof safetySchema>;
export type PrescriptionQuery = Yup.InferType<typeof prescriptionQuerySchema>;
export type SubmissionInput = { formId: string; answers: object };
