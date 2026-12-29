import * as Yup from "yup";
import { chosen, required } from "@/utils/validation";
import type { FieldType, FormField } from "./service";

export type Question = { key: string; label: string; type: FieldType; required: boolean; optionsText: string; savesTo: string; showKey: string; showValue: string };
export const hasOptions = (type: unknown): boolean => type === "select" || type === "multiselect";
const splitOptions = (text?: string): string[] => [...new Set((text ?? "").split("\n").map((line) => line.trim()).filter(Boolean))];
export const newQuestion = (): Question => ({ key: `q${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}`, label: "", type: "text", required: false, optionsText: "", savesTo: "", showKey: "", showValue: "" });

export const questionsSchema = Yup.array().of(Yup.object({ label: required("Question", 120), type: chosen("Answer type"), optionsText: Yup.string().test("two", "Write at least two options, one per line", (text, context) => !hasOptions(context.parent.type) || splitOptions(text).length >= 2), showValue: Yup.string().test("answer", "Write the answer that shows this question", (text, context) => !context.parent.showKey || Boolean(text?.trim())) }));
export const toQuestions = (fields: FormField[]): Question[] => fields.map(({ options, savesTo, showIf, ...field }) => ({ ...field, optionsText: options.join("\n"), savesTo: savesTo ?? "", showKey: showIf?.key ?? "", showValue: showIf?.value ?? "" }));
export const toFields = (questions: Question[]): FormField[] => questions.map(({ optionsText, savesTo, showKey, showValue, ...field }, index) => ({
  ...field, options: hasOptions(field.type) ? splitOptions(optionsText) : [], ...(savesTo && { savesTo }),
  // A condition is dropped when its question was removed.
  ...(questions.slice(0, index).some((other) => other.key === showKey) && { showIf: { key: showKey, value: showValue.trim() } }),
}));
