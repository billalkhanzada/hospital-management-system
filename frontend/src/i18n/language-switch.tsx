"use client";
import { cn } from "@/utils/cn";
import { useUiStore } from "@/stores/ui-store";

// Switches the whole interface between English and Urdu.
export function LanguageSwitch({ className }: { className?: string }) {
  const { language, setLanguage } = useUiStore();
  const next = language === "EN" ? "UR" : "EN";
  return (
    <button type="button" lang={next === "UR" ? "ur" : "en"} onClick={() => setLanguage(next)} className={cn("h-10 rounded-control px-3 text-sm font-semibold hover:bg-ink/5", className)}>
      {next === "UR" ? "اردو" : "English"}
    </button>
  );
}
