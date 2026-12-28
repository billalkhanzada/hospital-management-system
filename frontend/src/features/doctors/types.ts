import type { Named, Person, Specialty } from "@/types/api";

export type Doctor = Person & {
  userId: string; specialty: Specialty; qualifications: string | null; licenseNumber: string | null; consultationFee: string; bio: string | null; email: string; phone: string | null; status: "ACTIVE" | "INACTIVE"; acceptsOnline: boolean; locations: Named[];
};
export type Shift = { locationId: string; weekday: number; startsAt: number; endsAt: number };
export type TimeOff = { id: string; startsAt: string; endsAt: string; reason: string | null };
export type DoctorProfile = Doctor & { schedules: (Shift & { id: string })[]; timeOff: TimeOff[] };
export type Availability = { timezone: string; slotMinutes: number; isWorkingDay: boolean; slots: string[] };
export type DoctorInput = { specialty: string; qualifications: string; licenseNumber: string; consultationFee: string; bio: string; acceptsOnline: boolean };
