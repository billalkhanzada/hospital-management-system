import { useEffect } from "react";
import { useUiStore } from "@/stores/ui-store";

// Words a clinic can replace with its own, such as "Client" for "Patient".
export const LABEL_WORDS = { patient: ["Patient", "Patients"], doctor: ["Doctor", "Doctors"], visit: ["Visit", "Visits"], location: ["Branch", "Branches"] } as const;
export type LabelKey = keyof typeof LABEL_WORDS;
export const LABEL_KEYS = Object.keys(LABEL_WORDS) as LabelKey[];
export type Labels = Partial<Record<LabelKey, { one: string; many: string } | null>>;

const WORDS = /\b(patient|doctor|visit|location)(s?)\b/gi;
// Without a word of its own, a clinic calls its places branches.
const DEFAULTS: Labels = { location: { one: "Branch", many: "Branches" } };
const lower = (word: string): string => word.charAt(0).toLowerCase() + word.slice(1);

// Puts the clinic's own words into a text of the app and keeps capital letters.
export const applyLabels = (text: string, labels: Labels | null): string =>
  text.replace(WORDS, (found: string, word: string, plural: string) => {
    const key = word.toLowerCase() as LabelKey;
    const own = (labels?.[key] ?? DEFAULTS[key])?.[plural ? "many" : "one"];
    if (!own) return found;
    return found.charAt(0) === found.charAt(0).toUpperCase() ? own.charAt(0).toUpperCase() + own.slice(1) : lower(own);
  });

// Uses the words of the clinic whose page is open.
export const useClinicLabels = (labels: Labels | null | undefined): void => {
  const setLabels = useUiStore((state) => state.setLabels);
  useEffect(() => { setLabels(labels ?? null); return () => setLabels(null); }, [labels, setLabels]);
};
