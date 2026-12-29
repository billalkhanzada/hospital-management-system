import type { AppointmentStatus } from "@/features/appointments/types";
import type { InvoiceStatus } from "@/features/billing/types";
import type { PlannedExercise } from "@/features/charts/components/exercise-list";
import type { ResultItem } from "@/features/labs/components/result-table";
import type { Labels } from "@/i18n/labels";
import type { PatientDocument } from "@/features/patients/types";
import type { PublicForm } from "@/features/public/types";
import type { PatientRef } from "@/types/api";

export type PortalHome = {
  clinic: { labels: Labels | null; name: string; slug: string; brandColor: string; currency: string; onlineBookingOn: boolean; transferDetails: string | null; phone: string | null };
  patients: (PatientRef & { dateOfBirth: string })[];
};
type Name = { firstName: string; lastName: string };
export type PortalAppointment = { id: string; patientId: string; status: AppointmentStatus; startsAt: string; doctor: Name; location: { name: string; address: string | null; timezone: string }; };

export type PortalHealth = {
  prescriptions: { id: string; patientId: string; createdAt: string; notes: string | null; doctor: Name; items: { id: string; medicine: string; dosage: string; frequency: string; durationDays: number; instructions: string | null }[] }[];
  labs: { id: string; patientId: string; orderNumber: string; createdAt: string; items: ResultItem[] }[];
  exercisePlans: { id: string; patientId: string; title: string; items: PlannedExercise[] }[];
  vaccinations: { id: string; patientId: string; vaccine: string; dose: string | null; givenOn: string; nextDueOn: string | null }[];
};
export type PortalInvoice = {
  id: string; patientId: string; invoiceNumber: string; status: InvoiceStatus; total: string; paid: string; balance: string; createdAt: string; items: { id: string; description: string; quantity: number; total: string }[];
  installments: { id: string; dueOn: string; amount: string }[]; transferClaims: { id: string; amount: string; status: "PENDING" | "CONFIRMED" | "REJECTED"; reference: string }[];
};
export type PortalForm = PublicForm & { patientId: string };
export type PortalDocument = Pick<PatientDocument, "id" | "fileName" | "size" | "category" | "createdAt"> & { patientId: string };
