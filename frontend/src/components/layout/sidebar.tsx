"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { PanelLeft, X } from "@/components/ui/icons";
import { Logo, LogoMark } from "@/components/ui/logo";
import { useCurrentUser } from "@/features/auth/hooks";
import { useUiStore } from "@/stores/ui-store";
import { cn } from "@/utils/cn";
import { Navigation } from "./navigation";

export function Sidebar({ side }: { side: "start" | "end" }) {
  const { isSidebarCollapsed: isCollapsed, toggleSidebar } = useUiStore();
  const { organization } = useCurrentUser();
  return (
    <aside
      aria-label="Sidebar"
      className={cn("no-print sticky top-3 z-20 my-3 hidden h-[calc(100dvh-1.5rem)] shrink-0 flex-col rounded-panel bg-menu text-menu-ink shadow-float transition-[width] duration-300 ease-spring lg:flex", side === "start" ? "ms-3" : "order-last me-3", isCollapsed ? "w-[4.25rem]" : "w-61")}
    >
      <Link href="/dashboard" aria-label="Tendwell dashboard" className="focus-on-deep mx-3 mt-4 mb-3 flex h-10 items-center rounded-control px-1.5">{isCollapsed ? <LogoMark /> : <Logo />}</Link>
      <Navigation layout={isCollapsed ? "icons" : "list"} side={side} />
      <div className="flex items-center justify-between gap-2 border-t border-menu-line p-3">
        {!isCollapsed && <p className="min-w-0 truncate ps-2 text-[0.8125rem] text-menu-soft">{organization.name}</p>}
        <button type="button" onClick={toggleSidebar} aria-expanded={!isCollapsed} aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"} className="focus-on-deep grid size-10 shrink-0 place-items-center rounded-control text-menu-soft hover:bg-menu-raised hover:text-menu-ink">
          <PanelLeft className={cn("size-5", side === "end" ? "ltr:-scale-x-100" : "rtl:-scale-x-100")} aria-hidden />
        </button>
      </div>
    </aside>
  );
}

// The phone menu. A native dialog gives it a focus trap and Escape support.
export function MobileDrawer() {
  const setDrawerOpen = useUiStore((state) => state.setDrawerOpen);
  const ref = useRef<HTMLDialogElement>(null);
  const close = (): void => setDrawerOpen(false);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref} aria-label="Menu" onCancel={close} onClick={(event) => { if (event.target === event.currentTarget) close(); }}
      className="m-0 h-dvh max-h-none w-72 max-w-[85vw] animate-drawer-in rounded-e-panel bg-menu text-menu-ink rtl:animate-drawer-in-rtl"
    >
      <div className="flex min-h-full flex-col">
        <div className="flex items-center justify-between py-3 pe-2 ps-5"><Logo /><button type="button" aria-label="Close menu" onClick={close} className="focus-on-deep grid size-11 place-items-center rounded-control hover:bg-menu-raised"><X className="size-5" aria-hidden /></button></div>
        <Navigation layout="list" onNavigate={close} />
      </div>
    </dialog>
  );
}
