import type { Named, Person } from "@/types/api";

export type PatientRow = Person & { patientNumber: string; dateOfBirth: string; gender: string; phone: string; archivedAt: string | null; createdAt: string; location: Named };
export type Patient = PatientRow & {
  locationId: string; email: string | null; address: string | null; city: string | null; bloodGroup: string | null; notes: string | null;
  emergencyName: string | null; emergencyPhone: string | null; emergencyRelation: string | null;
};
export type PatientInput = Record<"locationId" | "firstName" | "lastName" | "dateOfBirth" | "gender" | "phone" | "email" | "address" | "city" | "bloodGroup" | "emergencyName" | "emergencyPhone" | "emergencyRelation" | "notes", string>;
export type HistoryEntry = { id: string; type: string; title: string; detail: string | null; status: "ACTIVE" | "RESOLVED"; createdAt: string };
export type PatientDocument = { id: string; fileName: string; mimeType: string; size: number; createdAt: string };

export const GENDER_LABELS = { FEMALE: "Female", MALE: "Male", OTHER: "Other", UNDISCLOSED: "Prefer not to say" } as const;
export const HISTORY_LABELS = { CONDITION: "Condition", ALLERGY: "Allergy", SURGERY: "Surgery", MEDICATION: "Medication", FAMILY: "Family history", OTHER: "Other" } as const;
