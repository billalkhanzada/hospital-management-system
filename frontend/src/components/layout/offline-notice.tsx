"use client";
import { useEffect, useSyncExternalStore } from "react";
import { useText } from "@/i18n/use-text";

const watch = (onChange: () => void): (() => void) => {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => { window.removeEventListener("online", onChange); window.removeEventListener("offline", onChange); };
};

// Says when the connection is lost, and prepares the offline page.
export function OfflineNotice() {
  const { say } = useText();
  const isOnline = useSyncExternalStore(watch, () => navigator.onLine, () => true);
  useEffect(() => {
    // Development files change without a new name, so only real builds are kept.
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) void navigator.serviceWorker.register("/sw.js").catch(() => undefined);
  }, []);
  if (isOnline) return null;
  return <p role="status" className="no-print fixed inset-x-0 bottom-0 z-50 bg-now px-4 py-2 text-center font-semibold text-ink">{say("You are offline. Changes cannot be saved until the connection is back.")}</p>;
}
