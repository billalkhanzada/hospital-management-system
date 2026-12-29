import type { AppointmentStatus } from "@/features/appointments/types";
import type { Labels } from "@/i18n/labels";
import type { PatientDocument } from "@/features/patients/types";
import type { PublicForm } from "@/features/public/types";
import type { PatientRef } from "@/types/api";

export type PortalHome = {
  clinic: { labels: Labels | null; name: string; slug: string; brandColor: string; onlineBookingOn: boolean; phone: string | null };
  patients: (PatientRef & { dateOfBirth: string })[];
};
type Name = { firstName: string; lastName: string };
export type PortalAppointment = { id: string; patientId: string; status: AppointmentStatus; startsAt: string; doctor: Name; location: { name: string; address: string | null; timezone: string }; };

export type PortalForm = PublicForm & { patientId: string };
export type PortalDocument = Pick<PatientDocument, "id" | "fileName" | "size" | "category" | "createdAt"> & { patientId: string };
