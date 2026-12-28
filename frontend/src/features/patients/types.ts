import type { FormField } from "@/features/specialty-forms/service";
import type { Named, PatientRef, Person } from "@/types/api";

export type PatientRow = Person & { patientNumber: string; dateOfBirth: string; gender: string; phone: string; archivedAt: string | null; createdAt: string; location: Named };
export type Patient = PatientRow & {
  locationId: string; email: string | null; address: string | null; city: string | null; bloodGroup: string | null; notes: string | null;
  emergencyName: string | null; emergencyPhone: string | null; emergencyRelation: string | null; messageChannel: MessageChannel; language: "EN" | "UR";
};
export type PatientInput = Record<"locationId" | "firstName" | "lastName" | "dateOfBirth" | "gender" | "phone" | "email" | "address" | "city" | "bloodGroup" | "emergencyName" | "emergencyPhone" | "emergencyRelation" | "notes" | "messageChannel" | "language", string>;
export type HistoryEntry = { id: string; type: string; title: string; detail: string | null; status: "ACTIVE" | "RESOLVED"; createdAt: string };
export type DocumentCategory = "DOCUMENT" | "PHOTO" | "XRAY";
export type PatientDocument = { id: string; fileName: string; mimeType: string; size: number; createdAt: string; category: DocumentCategory; bodyArea: string | null; takenOn: string | null };
type MessageChannel = "WHATSAPP" | "SMS" | "EMAIL" | "NONE";
export type Family = { members: (PatientRef & { phone: string })[]; linkedIds: string[]; lastLoginAt: string | null };
export type SentForm = { id: string; kind: "INTAKE" | "CONSENT"; name: string; status: "SENT" | "COMPLETED" | "CANCELLED"; completedAt: string | null; createdAt: string };
export type FilledForm = SentForm & { body: string | null; fields: FormField[]; answers: Record<string, unknown> | null; signerName: string | null; signature: string | null };
export type AiSummary = { overview: string; recent: string; attention: string };

export const GENDER_LABELS = { FEMALE: "Female", MALE: "Male", OTHER: "Other", UNDISCLOSED: "Prefer not to say" } as const;
export const CHANNEL_LABELS = { EMAIL: "Email", WHATSAPP: "WhatsApp", SMS: "SMS", NONE: "No messages" } as const;
export const LANGUAGE_LABELS = { EN: "English", UR: "Urdu" } as const;
export const CATEGORY_LABELS: Record<DocumentCategory, string> = { DOCUMENT: "Document", PHOTO: "Photo", XRAY: "X-ray" };
export const HISTORY_LABELS = { CONDITION: "Condition", ALLERGY: "Allergy", SURGERY: "Surgery", MEDICATION: "Medication", FAMILY: "Family history", OTHER: "Other" } as const;
