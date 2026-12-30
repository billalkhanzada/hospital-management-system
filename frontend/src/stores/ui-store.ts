import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Labels } from "@/i18n/labels";

type UiState = {
  isSidebarCollapsed: boolean;
  isDrawerOpen: boolean;
  // null shows every location the person can use.
  locationId: string | null;
  language: "EN" | "UR";
  // The clinic whose patient portal was opened last on this device.
  portalClinic: string | null;
  // The open clinic's own words for patient, doctor, visit and location.
  labels: Labels | null;
  setLabels: (labels: Labels | null) => void;
  toggleSidebar: () => void;
  setDrawerOpen: (isOpen: boolean) => void;
  setLocationId: (locationId: string | null) => void;
  setLanguage: (language: "EN" | "UR") => void;
  setPortalClinic: (portalClinic: string) => void;
};

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      isSidebarCollapsed: false, isDrawerOpen: false, locationId: null, language: "EN", portalClinic: null, labels: null,
      setLabels: (labels) => set({ labels }),
      toggleSidebar: () => set((state) => ({ isSidebarCollapsed: !state.isSidebarCollapsed })),
      setDrawerOpen: (isDrawerOpen) => set({ isDrawerOpen }),
      setLocationId: (locationId) => set({ locationId }),
      setLanguage: (language) => set({ language }),
      setPortalClinic: (portalClinic) => set({ portalClinic }),
    }),
    { name: "caremint-ui", partialize: ({ isSidebarCollapsed, locationId, language, portalClinic }) => ({ isSidebarCollapsed, locationId, language, portalClinic }) },
  ),
);
