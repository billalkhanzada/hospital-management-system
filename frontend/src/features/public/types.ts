import type { AppointmentStatus } from "@/features/appointments/types";
import type { FormField } from "@/features/specialty-forms/service";
import type { Specialty } from "@/types/api";

export type VisitMode = "IN_PERSON" | "VIDEO";
export type PublicLocation = { id: string; name: string; address: string | null; city: string | null; phone: string | null; timezone: string; hours: { weekday: number; opensAt: number; closesAt: number }[] };
export type PublicDoctor = { id: string; firstName: string; lastName: string; specialty: Specialty; qualifications: string | null; bio: string | null; consultationFee: string; locationIds: string[] };
export type ClinicPage = {
  name: string; slug: string; about: string | null; phone: string | null; email: string | null; brandColor: string; currency: string; bookingNotice: string | null; isBookingOpen: boolean; hasLogo: boolean; hasVideo: boolean;
  locations: PublicLocation[]; doctors: PublicDoctor[];
};
export type Slots = { slots: string[]; timezone: string; isWorkingDay: boolean };
export type VisitChoice = { locationId: string; doctorId: string; date: string; startsAt: string; mode: VisitMode; reason: string };
type ClinicName = { name: string; brandColor: string };
export type LinkedAppointment = { status: AppointmentStatus; startsAt: string; mode: VisitMode; patient: { firstName: string }; doctor: { firstName: string; lastName: string }; location: { name: string; address: string | null; phone: string | null; timezone: string }; clinic: ClinicName; videoLink: string | null };
export type PublicForm = { id: string; kind: "INTAKE" | "CONSENT"; name: string; body: string | null; fields: FormField[]; status: "SENT" | "COMPLETED"; completedAt: string | null; patient: { firstName: string }; organization: ClinicName };
export type FormAnswers = { answers: object; signerName: string; signature: string };
export type FeedbackPage = { clinic: ClinicName & { reviewUrl: string | null }; firstName: string; isDone: boolean };
export type Display = { clinic: ClinicName; location: string; timezone: string; tokens: { tokenNumber: number; calledAt: string | null; status: string; doctor: string }[] };
export type Plan = { key: string; name: string; monthlyPrice: string; currency: string; maxStaff: number; maxLocations: number; isActive: boolean };
