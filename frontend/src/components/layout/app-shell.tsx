"use client";
import { MotionConfig } from "motion/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { PageEnter, SPRING } from "@/components/ui/motion";
import { ErrorState, Skeleton } from "@/components/ui/states";
import { NewPasswordGate } from "@/features/auth/components/new-password-gate";
import { TwoStepGate } from "@/features/auth/components/two-step-gate";
import { useAuth } from "@/features/auth/hooks";
import { usePaintedPreferences, usePreferences } from "@/features/preferences/hooks";
import { useClinicLabels } from "@/i18n/labels";
import { useText } from "@/i18n/use-text";
import { useUiStore } from "@/stores/ui-store";
import { cn } from "@/utils/cn";
import { MenuBar, MenuDock } from "./menu-bar";
import { SectionNav } from "./section-nav";
import { MobileDrawer, Sidebar } from "./sidebar";
import { Topbar } from "./topbar";

// Protects every signed-in page and draws the frame around it.
export function AppShell({ children }: { children: ReactNode }) {
  const { user, isSignedOut, isError, error, refetch } = useAuth();
  const { isDrawerOpen, isSidebarCollapsed } = useUiStore();
  const { menu, header, motion } = usePreferences();
  const { say } = useText();
  const router = useRouter();
  const path = usePathname();
  useClinicLabels(user?.organization.labels);
  usePaintedPreferences();
  useEffect(() => {
    if (isSignedOut) router.replace(`/login?next=${encodeURIComponent(window.location.pathname)}`);
  }, [isSignedOut, router]);

  if (!user && isError && !isSignedOut) return <main className="grid min-h-dvh place-items-center"><ErrorState error={error} onRetry={() => void refetch()} /></main>;
  if (!user) {
    return (
      <div role="status" aria-label="Loading" className="flex min-h-dvh">
        <div className="hidden w-61 border-e border-menu-line bg-menu lg:block" />
        <div className="grow space-y-5 p-6 pt-20"><Skeleton className="h-8 w-56" /><Skeleton className="h-40" /><Skeleton className="h-64" /></div>
      </div>
    );
  }
  if (user.needsNewPassword) return <NewPasswordGate />;
  if (user.needsTwoStep) return <TwoStepGate />;
  const isMenuAtSide = menu === "start" || menu === "end";
  return (
    <MotionConfig transition={SPRING} reducedMotion={motion === "calm" ? "always" : "user"}>
      <div className="flex min-h-dvh">
        <a href="#main" className="sr-only z-50 rounded-control bg-surface px-4 py-2 font-semibold focus:not-sr-only focus:fixed focus:top-3 focus:start-3">{say("Skip to content")}</a>
        {isMenuAtSide && <Sidebar side={menu} />}
        {isDrawerOpen && <MobileDrawer />}
        <div className="flex min-w-0 grow flex-col">
          {menu === "top" && <MenuBar />}
          {menu === "bottom" && <MenuDock />}
          <Topbar isAtBottom={header === "bottom"} menu={menu} />
          <main id="main" className="mx-auto w-full max-w-[86rem] grow px-4 py-6 sm:px-6 lg:px-8 lg:py-7">
            {user.organization.isReadOnly && <p role="status" className="no-print mb-5 rounded-control bg-warn-tint px-4 py-3 text-warn">{say("Your plan has ended. You can read everything, but not change it.")} {user.permissions.includes("settings.manage") && <Link href="/subscription" className="font-semibold underline">{say("Subscription")}</Link>}</p>}
            <div className={cn(!isSidebarCollapsed && isMenuAtSide && "lg:hidden")}><SectionNav /></div>
            <PageEnter id={path}>{children}</PageEnter>
          </main>
        </div>
      </div>
    </MotionConfig>
  );
}
