import type { Named, Person, Specialty } from "@/types/api";

export type StaffMember = Person & {
  email: string; phone: string | null; status: "ACTIVE" | "INACTIVE"; lastLoginAt: string | null; jobTitle: string | null; qualifications: string | null; joinedOn: string | null;
  doctor: { id: string; specialty: Specialty } | null; roles: Named[]; locations: Named[];
};
export type StaffInput = { firstName: string; lastName: string; phone: string; jobTitle: string; qualifications: string; joinedOn: string; roleIds: string[]; locationIds: string[] };
export type NewStaffInput = StaffInput & { email: string; doctor: { specialty: string; qualifications: string; licenseNumber: string; consultationFee: string } | null };
