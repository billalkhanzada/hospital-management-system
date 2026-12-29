import type { Named, PatientRef, Person, Specialty } from "@/types/api";
import type { Tone } from "@/components/ui/badge";

export type AppointmentStatus = "SCHEDULED" | "CHECKED_IN" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED" | "NO_SHOW";
export type Appointment = {
  id: string; type: string; status: AppointmentStatus; startsAt: string; endsAt: string; reason: string | null; cancelReason: string | null; checkedInAt: string | null; completedAt: string | null;
  source: string; seriesId: string | null; visitType: Named | null; room: Named | null; tokenNumber: number | null; calledAt: string | null; confirmedAt: string | null; moveAskedAt: string | null; moveNote: string | null;
  encounterId: string | null; patient: PatientRef & { phone: string }; doctor: Person & { specialty: Specialty }; location: Named & { timezone: string };
};
export type HistoryEntry = { id: string; action: string; detail: { status?: string } | null; createdAt: string; user: { firstName: string; lastName: string } | null };
export type BookingInput = { patientId: string; doctorId: string; locationId: string; visitTypeId: string; roomId: string; startsAt: string; duration: number; reason: string; repeat?: { everyWeeks: number; times: number } };

export const TYPE_LABELS = { CONSULTATION: "Consultation", FOLLOW_UP: "Follow-up", PROCEDURE: "Procedure", CHECKUP: "Check-up" } as const;
export const STATUS_LABELS: Record<AppointmentStatus, string> = { SCHEDULED: "Scheduled", CHECKED_IN: "Waiting", IN_PROGRESS: "With doctor", COMPLETED: "Completed", CANCELLED: "Cancelled", NO_SHOW: "No-show" };
export const STATUS_TONES: Record<AppointmentStatus, Tone> = { SCHEDULED: "neutral", CHECKED_IN: "warn", IN_PROGRESS: "brand", COMPLETED: "good", CANCELLED: "neutral", NO_SHOW: "bad" };
export const typeLabel = ({ visitType, type }: Pick<Appointment, "visitType" | "type">): string => visitType?.name ?? TYPE_LABELS[type as keyof typeof TYPE_LABELS] ?? type;
