import * as Yup from "yup";
import { chosen, required } from "@/utils/validation";
import type { FieldType, FormField } from "./service";

export type Question = { key: string; label: string; type: FieldType; required: boolean; optionsText: string };
export const hasOptions = (type: unknown): boolean => type === "select" || type === "multiselect";
const splitOptions = (text?: string): string[] => [...new Set((text ?? "").split("\n").map((line) => line.trim()).filter(Boolean))];
export const newQuestion = (): Question => ({ key: `q${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}`, label: "", type: "text", required: false, optionsText: "" });

export const questionsSchema = Yup.array().of(Yup.object({ label: required("Question", 120), type: chosen("Answer type"), optionsText: Yup.string().test("two", "Write at least two options, one per line", (text, context) => !hasOptions(context.parent.type) || splitOptions(text).length >= 2) }));
export const toQuestions = (fields: FormField[]): Question[] => fields.map((field) => ({ ...field, optionsText: field.options.join("\n") }));
export const toFields = (questions: Question[]): FormField[] => questions.map(({ optionsText, ...field }) => ({ ...field, options: hasOptions(field.type) ? splitOptions(optionsText) : [] }));
