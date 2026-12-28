import { create } from "zustand";
import { persist } from "zustand/middleware";

type UiState = {
  isSidebarCollapsed: boolean;
  isDrawerOpen: boolean;
  // null shows every location the person can use.
  locationId: string | null;
  toggleSidebar: () => void;
  setDrawerOpen: (isOpen: boolean) => void;
  setLocationId: (locationId: string | null) => void;
};

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      isSidebarCollapsed: false, isDrawerOpen: false, locationId: null,
      toggleSidebar: () => set((state) => ({ isSidebarCollapsed: !state.isSidebarCollapsed })),
      setDrawerOpen: (isDrawerOpen) => set({ isDrawerOpen }),
      setLocationId: (locationId) => set({ locationId }),
    }),
    { name: "tendwell-ui", partialize: ({ isSidebarCollapsed, locationId }) => ({ isSidebarCollapsed, locationId }) },
  ),
);
