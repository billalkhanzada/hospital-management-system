import { create } from "zustand";
import { persist } from "zustand/middleware";

type UiState = {
  isSidebarCollapsed: boolean;
  isDrawerOpen: boolean;
  // null shows every location the person can use.
  locationId: string | null;
  language: "EN" | "UR";
  // The clinic whose patient portal was opened last on this device.
  portalClinic: string | null;
  toggleSidebar: () => void;
  setDrawerOpen: (isOpen: boolean) => void;
  setLocationId: (locationId: string | null) => void;
  setLanguage: (language: "EN" | "UR") => void;
  setPortalClinic: (portalClinic: string) => void;
};

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      isSidebarCollapsed: false, isDrawerOpen: false, locationId: null, language: "EN", portalClinic: null,
      toggleSidebar: () => set((state) => ({ isSidebarCollapsed: !state.isSidebarCollapsed })),
      setDrawerOpen: (isDrawerOpen) => set({ isDrawerOpen }),
      setLocationId: (locationId) => set({ locationId }),
      setLanguage: (language) => set({ language }),
      setPortalClinic: (portalClinic) => set({ portalClinic }),
    }),
    { name: "tendwell-ui", partialize: ({ isSidebarCollapsed, locationId, language, portalClinic }) => ({ isSidebarCollapsed, locationId, language, portalClinic }) },
  ),
);
