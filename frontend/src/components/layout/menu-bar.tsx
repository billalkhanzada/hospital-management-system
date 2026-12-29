"use client";
import Link from "next/link";
import { Logo } from "@/components/ui/logo";
import { Navigation } from "./navigation";

// The main menu above the page. Sub-pages appear below it as a second row.
export function MenuBar() {
  return (
    <div className="no-print mx-3 mt-3 hidden items-start gap-3 rounded-panel bg-menu p-2.5 text-menu-ink shadow-float lg:flex">
      <Link href="/dashboard" aria-label="Tendwell dashboard" className="focus-on-deep flex h-10 shrink-0 items-center rounded-control ps-2 pe-3"><Logo /></Link>
      <Navigation layout="row" />
    </div>
  );
}

// The main menu as a row of icons that stays at the lower edge of the screen.
export function MenuDock() {
  return (
    <div className="no-print sticky bottom-3 z-20 order-3 mx-auto mt-2 hidden max-w-[calc(100%-1.5rem)] rounded-panel bg-menu p-1.5 text-menu-ink shadow-float lg:block">
      <Navigation layout="dock" />
    </div>
  );
}
