"use client";
import { QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import { MotionProvider } from "@/components/ui/motion";
import { Toaster } from "@/components/ui/toaster";
import { OfflineNotice } from "./offline-notice";
import { useLanguage } from "@/i18n/use-text";
import { createQueryClient } from "@/lib/query-client";

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(createQueryClient);
  const language = useLanguage();
  // Urdu is read from right to left.
  useEffect(() => { Object.assign(document.documentElement, { lang: language === "UR" ? "ur" : "en", dir: language === "UR" ? "rtl" : "ltr" }); }, [language]);
  return <QueryClientProvider client={queryClient}><MotionProvider>{children}<OfflineNotice /><Toaster /></MotionProvider></QueryClientProvider>;
}
