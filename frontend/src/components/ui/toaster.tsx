"use client";
import { CircleCheck, CircleX, Info, TriangleAlert, X } from "@/components/ui/icons";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { useEffect, useRef } from "react";
import { useText } from "@/i18n/use-text";
import { useToastStore } from "@/stores/toast-store";

const ICONS = { success: [CircleCheck, "text-good"], error: [CircleX, "text-bad"], warning: [TriangleAlert, "text-warn"], info: [Info, "text-brand"] } as const;

// Lists messages in the browser's top layer so they also show above dialogs.
export function Toaster() {
  const { say } = useText();
  const { toasts, dismiss } = useToastStore();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    // Opening it again lifts new messages above a dialog that opened in between.
    if (!toasts.length) return;
    if (element.matches(":popover-open")) element.hidePopover();
    element.showPopover();
  }, [toasts]);
  return (
    <div ref={ref} popover="manual" role="region" aria-label="Messages" aria-live="polite" className="no-print fixed inset-auto end-0 bottom-0 m-4 w-[min(24rem,calc(100vw-2rem))] space-y-2 overflow-visible bg-transparent">
      <AnimatePresence initial={false}>{toasts.map((toast) => {
        const [Icon, color] = ICONS[toast.tone];
        return (
          <m.div key={toast.id} layout initial={{ opacity: 0, y: 24, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, x: 40 }} role={toast.tone === "error" ? "alert" : "status"} className="flex items-start gap-3 rounded-panel bg-surface py-3 pe-2 ps-4 text-sm text-ink shadow-float">
            <Icon className={`mt-0.5 size-4.5 shrink-0 ${color}`} aria-hidden />
            <p className="grow pt-px">{say(toast.message)}</p>
            <button type="button" aria-label="Dismiss message" onClick={() => dismiss(toast.id)} className="rounded p-1 text-ink-faint hover:text-ink"><X className="size-4" aria-hidden /></button>
          </m.div>
        );
      })}</AnimatePresence>
    </div>
  );
}
