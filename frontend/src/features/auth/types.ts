import type { Preferences } from "@/features/preferences/options";
import type { Labels } from "@/i18n/labels";
import type { ModuleKey, Permission, Specialty } from "@/types/api";

export type UserLocation = { id: string; name: string; code: string; timezone: string };
type Branch = { id: string; name: string; address: string | null; city: string | null; phone: string | null; whatsapp: string | null; email: string | null; isActive: boolean };
export type CurrentUser = {
  id: string; email: string; firstName: string; lastName: string; phone: string | null; roles: string[]; permissions: Permission[]; modulesOff: ModuleKey[]; doctorId: string | null; hasAllLocations: boolean;
  isTwoFactorOn: boolean; needsTwoStep: boolean; needsNewPassword: boolean; isPlatformAdmin: boolean; preferences: Partial<Preferences> | null;
  organization: {
    name: string; slug: string; timezone: string; currency: string; brandColor: string; specialties: Specialty[]; taxRate: string; phone: string | null; email: string | null; branches: Branch[]; address: string | null; city: string | null; whatsapp: string | null; website: string | null; licenseNumber: string | null; taxNumber: string | null; salesTaxNumber: string | null;
    labels: Labels | null; staffNeedTwoStep: boolean; hasLogo: boolean; phoneCode: string; status: "TRIAL" | "ACTIVE" | "SUSPENDED"; trialEndsAt: string | null; isReadOnly: boolean;
  };
  locations: UserLocation[];
};
