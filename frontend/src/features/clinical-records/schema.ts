import * as Yup from "yup";
import { chosen, optional, required } from "@/utils/validation";

const measurement = (label: string, min: number, max: number, whole = true) => {
  const rule = Yup.number().transform((value: number, original: unknown) => (original === "" ? undefined : value)).typeError("Enter a number").min(min, `${label} must be ${min} to ${max}`).max(max, `${label} must be ${min} to ${max}`);
  return whole ? rule.integer("Enter a whole number") : rule;
};

export const VITAL_FIELDS = [
  { name: "systolic", label: "Systolic", unit: "mmHg", min: 40, max: 300, whole: true }, { name: "diastolic", label: "Diastolic", unit: "mmHg", min: 20, max: 200, whole: true },
  { name: "heartRate", label: "Heart rate", unit: "bpm", min: 20, max: 300, whole: true }, { name: "respiratoryRate", label: "Respiratory rate", unit: "per min", min: 4, max: 100, whole: true },
  { name: "temperatureC", label: "Temperature", unit: "°C", min: 25, max: 45, whole: false }, { name: "oxygenSaturation", label: "Oxygen saturation", unit: "%", min: 30, max: 100, whole: true },
  { name: "weightKg", label: "Weight", unit: "kg", min: 0.3, max: 500, whole: false }, { name: "heightCm", label: "Height", unit: "cm", min: 20, max: 260, whole: false },
] as const;

export const vitalsSchema = Yup.object(Object.fromEntries(VITAL_FIELDS.map((field) => [field.name, measurement(field.label, field.min, field.max, field.whole)])));
export const notesSchema = Yup.object({ chiefComplaint: required("Main complaint", 255), symptoms: optional("Symptoms", 10_000), notes: optional("Notes", 20_000), followUpOn: Yup.string() });
export const diagnosisSchema = Yup.object({ description: required("Diagnosis", 255), code: optional("Code", 20), type: chosen("Type") });
export const planSchema = Yup.object({ title: required("Title", 150), detail: required("Plan", 5000), sessionsPlanned: measurement("Sessions", 1, 200) });
export const addendumSchema = Yup.object({ text: required("Addendum", 5000) });
