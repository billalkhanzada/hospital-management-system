import * as Yup from "yup";
import type { TemplateItem } from "@/features/catalogs/service";
import { numberIn, optional, required } from "@/utils/validation";

export type MedicineValues = { key: string; medicineId: string; medicine: string; dosage: string; frequency: string; durationDays: string; instructions: string };

export const emptyMedicine = (): MedicineValues => ({ key: crypto.randomUUID(), medicineId: "", medicine: "", dosage: "", frequency: "", durationDays: "", instructions: "" });
export const toItemValues = (items: TemplateItem[]): MedicineValues[] => items.map((item) => ({ ...emptyMedicine(), ...item, medicineId: item.medicineId ?? "", durationDays: String(item.durationDays), instructions: item.instructions ?? "" }));
export const medicineItemsSchema = Yup.array().of(Yup.object({
  medicine: required("Medicine", 150), dosage: required("Dosage", 80), frequency: required("Frequency", 80), instructions: optional("Instructions", 255), durationDays: numberIn("Days", 1, 365).required("Days are required"),
}));

// Common instructions a doctor can print in Urdu.
export const URDU_INSTRUCTIONS = ["کھانے کے بعد", "کھانے سے پہلے", "خالی پیٹ", "رات کو سونے سے پہلے", "پانی کے ساتھ", "ضرورت پڑنے پر"];
