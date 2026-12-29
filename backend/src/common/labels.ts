import * as Yup from "yup";
import { requiredText } from "../validators/fields.js";

// Words a clinic can replace with its own on every staff and patient screen.
export const LABEL_KEYS = ["patient", "doctor", "visit", "location"] as const;
export type Labels = Partial<Record<(typeof LABEL_KEYS)[number], { one: string; many: string }>>;

const word = Yup.object({ one: requiredText("Word for one", 30), many: requiredText("Word for several", 30) }).nullable().default(null);
export const labelsSchema = Yup.object(Object.fromEntries(LABEL_KEYS.map((key) => [key, word]))) as unknown as Yup.ObjectSchema<Record<(typeof LABEL_KEYS)[number], { one: string; many: string } | null>>;
