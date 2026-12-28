"use client";
import { useRouter } from "next/navigation";
import { useEffect, type CSSProperties, type ReactNode } from "react";
import { ErrorState, Skeleton } from "@/components/ui/states";
import { useAuth } from "@/features/auth/hooks";
import { useUiStore } from "@/stores/ui-store";
import { SectionNav } from "./section-nav";
import { MobileDrawer, Sidebar } from "./sidebar";
import { Topbar } from "./topbar";

// Chooses dark or white button text so any brand color stays readable.
const readableOn = (hex: string): string => {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16) / 255).map((value) => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue > 0.3 ? "#14222b" : "#ffffff";
};

// Protects every signed-in page and draws the frame around it.
export function AppShell({ children }: { children: ReactNode }) {
  const { user, isSignedOut, isError, error, refetch } = useAuth();
  const { isDrawerOpen, isSidebarCollapsed } = useUiStore();
  const router = useRouter();
  useEffect(() => {
    if (isSignedOut) router.replace(`/login?next=${encodeURIComponent(window.location.pathname)}`);
  }, [isSignedOut, router]);

  if (!user && isError && !isSignedOut) return <main className="grid min-h-dvh place-items-center"><ErrorState error={error} onRetry={() => void refetch()} /></main>;
  if (!user) {
    return (
      <div role="status" aria-label="Loading" className="flex min-h-dvh">
        <div className="hidden w-60 bg-deep lg:block" />
        <div className="grow space-y-5 p-6 pt-20"><Skeleton className="h-8 w-56" /><Skeleton className="h-40" /><Skeleton className="h-64" /></div>
      </div>
    );
  }
  const brand = { "--color-brand": user.organization.brandColor, "--color-on-brand": readableOn(user.organization.brandColor) } as CSSProperties;
  return (
    <div style={brand} className="flex min-h-dvh">
      <a href="#main" className="sr-only z-50 rounded-control bg-surface px-4 py-2 font-semibold focus:not-sr-only focus:fixed focus:top-3 focus:left-3">Skip to content</a>
      <Sidebar />
      {isDrawerOpen && <MobileDrawer />}
      <div className="flex min-w-0 grow flex-col">
        <Topbar />
        <main id="main" className="mx-auto w-full max-w-[86rem] grow px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{isSidebarCollapsed && <SectionNav />}{children}</main>
      </div>
    </div>
  );
}
