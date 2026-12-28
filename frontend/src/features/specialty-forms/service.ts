import { getJson, postJson, putJson } from "@/lib/api";
import type { Specialty } from "@/types/api";

export const FIELD_TYPE_LABELS = { text: "Short text", textarea: "Long text", number: "Number", select: "One choice", multiselect: "Several choices", checkbox: "Yes or no", date: "Date", scale: "Scale 0 to 10", teeth: "Tooth chart" } as const;
export type FieldType = keyof typeof FIELD_TYPE_LABELS;
export type FormField = { key: string; label: string; type: FieldType; required: boolean; options: string[] };
export type SpecialtyForm = { id: string; key: string; version: number; name: string; specialty: Specialty; fields: FormField[]; isActive: boolean };
export type SpecialtyFormInput = Pick<SpecialtyForm, "name" | "fields" | "isActive"> & { specialty: string };

export const fetchForms = () => getJson<SpecialtyForm[]>("/specialty-forms");
export const saveForm = ({ id, ...input }: SpecialtyFormInput & { id?: string }) => (id ? putJson<SpecialtyForm>(`/specialty-forms/${id}`, input) : postJson<SpecialtyForm>("/specialty-forms", input));
