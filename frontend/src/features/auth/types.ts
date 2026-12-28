import type { Permission, Specialty } from "@/types/api";

export type UserLocation = { id: string; name: string; code: string; timezone: string };
export type CurrentUser = {
  id: string; email: string; firstName: string; lastName: string; phone: string | null; roles: string[]; permissions: Permission[]; doctorId: string | null; hasAllLocations: boolean;
  isTwoFactorOn: boolean; isPlatformAdmin: boolean;
  organization: {
    name: string; slug: string; timezone: string; currency: string; brandColor: string; specialties: Specialty[]; taxRate: string; phone: string | null; email: string | null; address: string | null; taxNumber: string | null; salesTaxNumber: string | null;
    hasLogo: boolean; hasVideo: boolean; status: "TRIAL" | "ACTIVE" | "SUSPENDED"; trialEndsAt: string | null; isReadOnly: boolean;
  };
  locations: UserLocation[];
};
