import type { Permission, Specialty } from "@/types/api";

export type UserLocation = { id: string; name: string; code: string; timezone: string };
export type CurrentUser = {
  id: string; email: string; firstName: string; lastName: string; phone: string | null; roles: string[]; permissions: Permission[]; doctorId: string | null; hasAllLocations: boolean;
  organization: { name: string; timezone: string; currency: string; brandColor: string; specialties: Specialty[]; taxRate: string };
  locations: UserLocation[];
};
