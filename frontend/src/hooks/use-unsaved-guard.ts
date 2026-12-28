import { useEffect } from "react";
import { toast } from "@/stores/toast-store";

// Stops links, refresh and closing the tab while text is not saved.
export const useUnsavedGuard = (isDirty: boolean): void => {
  useEffect(() => {
    if (!isDirty) return;
    const warnBeforeUnload = (event: BeforeUnloadEvent): void => event.preventDefault();
    const stopLink = (event: MouseEvent): void => {
      const link = (event.target as Element).closest("a[href]");
      if (!link || event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      event.stopPropagation();
      toast.warning("Your notes are not saved. Save or discard them before leaving.");
    };
    window.addEventListener("beforeunload", warnBeforeUnload);
    document.addEventListener("click", stopLink, true);
    return () => {
      window.removeEventListener("beforeunload", warnBeforeUnload);
      document.removeEventListener("click", stopLink, true);
    };
  }, [isDirty]);
};
