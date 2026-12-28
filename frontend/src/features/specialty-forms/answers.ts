import * as Yup from "yup";
import { formatDay } from "@/utils/format";
import type { FormField } from "./service";

const isList = (field: FormField): boolean => field.type === "multiselect" || field.type === "teeth";

export const emptyAnswers = (fields: FormField[]): Record<string, unknown> => Object.fromEntries(fields.map((field) => [field.key, isList(field) ? [] : field.type === "checkbox" ? false : ""]));

// Builds live validation for one question. The API repeats these checks.
const rule = (field: FormField): Yup.Schema => {
  const message = `${field.label} is required`;
  if (isList(field)) return field.required ? Yup.array().min(1, message) : Yup.array();
  if (field.type === "checkbox") return Yup.boolean();
  if (field.type === "number") { const number = Yup.number().transform((value: number, original: unknown) => (original === "" ? undefined : value)).typeError("Enter a number"); return field.required ? number.required(message) : number; }
  const text = Yup.string().trim().max(field.type === "text" ? 255 : 5000, "This answer is too long");
  return field.required ? text.required(message) : text;
};

export const answersSchema = (fields: FormField[]) => Yup.object(Object.fromEntries(fields.map((field) => [field.key, rule(field)])));

// Turns a stored answer into readable text.
export const showAnswer = (field: FormField, value: unknown): string => {
  if (value === undefined || value === null || value === "") return "";
  if (Array.isArray(value)) return value.join(", ");
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (field.type === "scale") return `${String(value)} of 10`;
  return field.type === "date" ? formatDay(String(value)) : String(value);
};
