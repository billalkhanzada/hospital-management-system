import type { Specialty } from "@/types/api";

export const SPECIALTY_LABELS: Record<Specialty, string> = { GENERAL: "General outpatient", DENTAL: "Dental", DERMATOLOGY: "Dermatology", PHYSIOTHERAPY: "Physiotherapy" };
export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;
// Weeks are shown from Monday.
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

export type Option = { value: string; label: string };

// Turns a label map into select options.
export const toOptions = (labels: Record<string, string>): Option[] => Object.entries(labels).map(([value, label]) => ({ value, label }));
