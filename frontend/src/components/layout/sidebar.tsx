"use client";
import { PanelLeftClose, PanelLeftOpen, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { Logo, LogoMark } from "@/components/ui/logo";
import { useCurrentUser } from "@/features/auth/hooks";
import { useUiStore } from "@/stores/ui-store";
import { cn } from "@/utils/cn";
import { Navigation } from "./navigation";

export function Sidebar() {
  const { isSidebarCollapsed: isCollapsed, toggleSidebar } = useUiStore();
  const { organization } = useCurrentUser();
  const Icon = isCollapsed ? PanelLeftOpen : PanelLeftClose;
  return (
    <aside aria-label="Sidebar" className={cn("no-print sticky top-0 z-20 hidden h-dvh shrink-0 flex-col bg-deep text-white transition-[width] duration-200 lg:flex", isCollapsed ? "w-[4.25rem]" : "w-60")}>
      <Link href="/dashboard" aria-label="Tendwell dashboard" className="focus-on-deep mx-3 mt-4 mb-3 flex h-10 items-center rounded-control px-1.5">{isCollapsed ? <LogoMark /> : <Logo />}</Link>
      <Navigation isCollapsed={isCollapsed} />
      <div className="flex items-center justify-between gap-2 border-t border-white/12 p-3">
        {!isCollapsed && <p className="min-w-0 truncate ps-3 text-[0.8125rem] text-white/70">{organization.name}</p>}
        <button type="button" onClick={toggleSidebar} aria-expanded={!isCollapsed} aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"} className="focus-on-deep grid size-10 shrink-0 place-items-center rounded-control text-white/75 hover:bg-white/8 hover:text-white">
          <Icon className="size-[1.125rem] rtl:-scale-x-100" aria-hidden />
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
      className="m-0 h-dvh max-h-none w-72 max-w-[85vw] animate-drawer-in rtl:animate-drawer-in-rtl bg-deep text-white"
    >
      <div className="flex min-h-full flex-col">
        <div className="flex items-center justify-between py-3 pe-2 ps-5"><Logo /><button type="button" aria-label="Close menu" onClick={close} className="focus-on-deep grid size-11 place-items-center rounded-control hover:bg-white/8"><X className="size-5" aria-hidden /></button></div>
        <Navigation onNavigate={close} />
      </div>
    </dialog>
  );
}
