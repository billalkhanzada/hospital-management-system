import { getJson, postJson, putJson } from "@/lib/api";
import type { Specialty } from "@/types/api";

export const FIELD_TYPE_LABELS = { text: "Short text", textarea: "Long text", number: "Number", select: "One choice", multiselect: "Several choices", checkbox: "Yes or no", date: "Date", scale: "Scale 0 to 10", teeth: "Tooth chart", file: "Photo or file" } as const;
// Where a patient's answer goes in the record, so staff never type it again.
export const SAVES_TO_LABELS = {
  phone: "Phone", email: "Email", address: "Address", city: "City", bloodGroup: "Blood group", emergencyName: "Emergency contact name", emergencyPhone: "Emergency contact phone", emergencyRelation: "Emergency contact relationship",
  guardianName: "Guardian name", guardianPhone: "Guardian phone", guardianRelation: "Guardian relationship", allergies: "Allergies", conditions: "Conditions", medicines: "Medicines", surgeries: "Surgeries", familyHistory: "Family history",
  insurer: "Insurance company", policyNumber: "Policy number", policyExpiresOn: "Policy last day", insuranceCard: "Insurance card", identity: "Identity document", referral: "Referral letter",
} as const;
export type FieldType = keyof typeof FIELD_TYPE_LABELS;
export type FormField = { key: string; label: string; type: FieldType; required: boolean; options: string[]; savesTo?: string | null; showIf?: { key: string; value: string } | null };
export type SpecialtyForm = { id: string; key: string; version: number; name: string; specialty: Specialty; fields: FormField[]; isActive: boolean };
export type SpecialtyFormInput = Pick<SpecialtyForm, "name" | "fields" | "isActive"> & { specialty: string };

export const fetchForms = () => getJson<SpecialtyForm[]>("/specialty-forms");
export const saveForm = ({ id, ...input }: SpecialtyFormInput & { id?: string }) => (id ? putJson<SpecialtyForm>(`/specialty-forms/${id}`, input) : postJson<SpecialtyForm>("/specialty-forms", input));
