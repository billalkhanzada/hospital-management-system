import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { KEYS } from "@/constants/query-keys";
import { toApiError } from "@/lib/api";
import { toast } from "@/stores/toast-store";
import { useUiStore } from "@/stores/ui-store";
import type { ModuleKey, Permission } from "@/types/api";
import { canUse } from "@/utils/access";
import * as service from "./service";
import type { CurrentUser } from "./types";

// Loads the session once and shares it with every component.
export const useAuth = () => {
  const query = useQuery({ queryKey: [KEYS.me], queryFn: service.fetchCurrentUser, staleTime: 5 * 60_000 });
  return { ...query, user: query.data ?? null, isSignedOut: query.isError && toApiError(query.error).status === 401 };
};

// Returns the signed-in user. Use only inside the signed-in area.
export const useCurrentUser = (): CurrentUser => {
  const { user } = useAuth();
  if (!user) throw new Error("useCurrentUser needs a signed-in user");
  return user;
};

// Checks permissions for display only. The API enforces them.
export const usePermissions = () => {
  const user = useCurrentUser();
  return { can: (key: Permission): boolean => canUse(user, key), isOn: (key: ModuleKey): boolean => !user.modulesOff.includes(key) };
};

export const useLogout = () => {
  const router = useRouter();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: service.logout,
    // Clearing the cache keeps patient data away from the next person.
    onSuccess: () => { router.replace("/login"); queryClient.clear(); },
    onError: (error) => toast.error(toApiError(error).message),
  });
};

// Returns the chosen location, or null when all locations are shown.
export const useActiveLocation = () => {
  const { locations, organization } = useCurrentUser();
  const stored = useUiStore((state) => state.locationId);
  const location = locations.find((item) => item.id === stored) ?? (locations.length === 1 ? locations[0] : undefined) ?? null;
  return { location, locationId: location?.id ?? null, locations, timezone: location?.timezone ?? organization.timezone };
};
