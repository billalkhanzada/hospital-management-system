import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useSyncExternalStore } from "react";
import { KEYS } from "@/constants/query-keys";
import { useAuth } from "@/features/auth/hooks";
import type { CurrentUser } from "@/features/auth/types";
import { putJson, toApiError } from "@/lib/api";
import { toast } from "@/stores/toast-store";
import { themeColors } from "@/utils/brand";
import { DEFAULTS, paintPreferences, type Preferences } from "./options";

const DARK = "(prefers-color-scheme: dark)";
const watchDark = (onChange: () => void): (() => void) => {
  const query = window.matchMedia(DARK);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};

// Returns the choices of the signed-in person, with defaults for anything not chosen yet.
export const usePreferences = (): Preferences => ({ ...DEFAULTS, ...useAuth().user?.preferences });

export const useIsDark = (): boolean => {
  const { theme } = usePreferences();
  const isDeviceDark = useSyncExternalStore(watchDark, () => window.matchMedia(DARK).matches, () => false);
  return theme === "auto" ? isDeviceDark : theme === "dark";
};

// Keeps theme, colors, font and text size on the page while the signed-in area is open.
export const usePaintedPreferences = (): void => {
  const { theme, font, size, motion, menuColor, accent } = usePreferences();
  const isDark = useIsDark();
  const clinicColor = useAuth().user?.organization.brandColor;
  const color = clinicColor && (accent ?? clinicColor);
  useEffect(() => (color ? paintPreferences({ theme, font, size, motion, menuColor }, isDark, themeColors(color, isDark, menuColor === "brand")) : undefined), [color, theme, font, size, motion, menuColor, isDark]);
};

let timer: number | undefined;

// Shows a change at once and saves it to the account after a short pause.
export const useSavePreferences = () => {
  const queryClient = useQueryClient();
  return (change: Partial<Preferences>): void => {
    const user = queryClient.getQueryData<CurrentUser>([KEYS.me]);
    if (!user) return;
    const preferences = { ...DEFAULTS, ...user.preferences, ...change };
    queryClient.setQueryData<CurrentUser>([KEYS.me], { ...user, preferences });
    window.clearTimeout(timer);
    timer = window.setTimeout(() => void putJson("/auth/preferences", preferences).catch((error: unknown) => toast.error(toApiError(error).message)), 500);
  };
};
