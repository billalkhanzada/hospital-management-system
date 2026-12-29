import type { AppointmentStatus } from "@/features/appointments/types";
import type { FormField } from "@/features/specialty-forms/service";
import type { FormTranslation } from "@/i18n/form-language";
import type { Labels } from "@/i18n/labels";
import type { Specialty } from "@/types/api";

export type PublicLocation = { id: string; name: string; address: string | null; city: string | null; phone: string | null; timezone: string; hours: { weekday: number; opensAt: number; closesAt: number }[] };
export type PublicDoctor = { id: string; firstName: string; lastName: string; specialty: Specialty; qualifications: string | null; bio: string | null; locationIds: string[] };
export type ClinicPage = {
  labels: Labels | null; name: string; slug: string; about: string | null; phone: string | null; email: string | null; brandColor: string; bookingNotice: string | null; isBookingOpen: boolean; hasLogo: boolean;
  locations: PublicLocation[]; doctors: PublicDoctor[]; visitTypes: { id: string; name: string; minutes: number; doctorIds: string[] }[];
};
export type Slots = { slots: string[]; timezone: string; isWorkingDay: boolean };
export type VisitChoice = { visitTypeId: string; locationId: string; doctorId: string; date: string; startsAt: string; reason: string };
type ClinicName = { name: string; brandColor: string; labels: Labels | null };
export type LinkedAppointment = { status: AppointmentStatus; confirmedAt: string | null; moveAskedAt: string | null; startsAt: string; patient: { firstName: string }; doctor: { firstName: string; lastName: string }; location: { name: string; address: string | null; phone: string | null; timezone: string }; clinic: ClinicName };
export type PublicForm = { id: string; kind: "INTAKE" | "CONSENT"; name: string; body: string | null; fields: FormField[]; translations: FormTranslation[]; status: "SENT" | "NEEDS_CORRECTION" | "COMPLETED"; completedAt: string | null; answers: Record<string, unknown> | null; savedAt: string | null; correctionNote: string | null; documents: { id: string; fileName: string }[]; patient: { firstName: string }; organization: ClinicName };
export type FormAnswers = { answers: object; signerName: string; signature: string };
