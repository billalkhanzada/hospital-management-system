"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { Dropdown, menuItemClass } from "@/components/ui/dropdown";
import { Logo } from "@/components/ui/logo";
import { ErrorState, Skeleton } from "@/components/ui/states";
import { NewPasswordGate } from "@/features/auth/components/new-password-gate";
import { TwoStepGate } from "@/features/auth/components/two-step-gate";
import { useAuth, useLogout } from "@/features/auth/hooks";
import type { CurrentUser } from "@/features/auth/types";
import { usePaintedPreferences } from "@/features/preferences/hooks";
import { LanguageSwitch } from "@/i18n/language-switch";
import { useText } from "@/i18n/use-text";
import { cn } from "@/utils/cn";
import { fullName, initials } from "@/utils/format";

const PAGES = [{ label: "Clinics", href: "/clinics" }, { label: "Plans", href: "/plans" }, { label: "Email", href: "/email" }] as const;

// The frame of the product owner's website. It has no patients, so it stays small.
export function OwnerShell({ children }: { children: ReactNode }) {
  const { user, isSignedOut, isError, error, refetch } = useAuth();
  const { say } = useText();
  const router = useRouter();
  usePaintedPreferences();
  useEffect(() => {
    if (isSignedOut) router.replace(`/login?next=${encodeURIComponent(window.location.pathname)}`);
  }, [isSignedOut, router]);

  if (!user && isError && !isSignedOut) return <main className="grid min-h-dvh place-items-center"><ErrorState error={error} onRetry={() => void refetch()} /></main>;
  if (!user) return <div role="status" aria-label="Loading" className="mx-auto max-w-6xl space-y-5 px-4 py-24 sm:px-6"><Skeleton className="h-9 w-48" /><Skeleton className="h-80" /></div>;
  if (user.needsNewPassword) return <NewPasswordGate />;
  if (user.needsTwoStep) return <TwoStepGate />;
  return (
    <>
      <a href="#main" className="sr-only z-50 rounded-control bg-surface px-4 py-2 font-semibold focus:not-sr-only focus:fixed focus:top-3 focus:start-3">{say("Skip to content")}</a>
      <OwnerHeader user={user} />
      <main id="main" className="mx-auto w-full max-w-6xl px-4 py-7 sm:px-6 sm:py-9">{children}</main>
    </>
  );
}

function OwnerHeader({ user }: { user: CurrentUser }) {
  const { say } = useText();
  const path = usePathname();
  const logout = useLogout();
  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-8 px-4 sm:h-16 sm:flex-nowrap sm:px-6">
        <Link href="/clinics" className="py-3"><Logo /></Link>
        <nav aria-label={say("Main menu")} className="order-last flex gap-6 self-stretch max-sm:w-full sm:order-none">
          {PAGES.map(({ label, href }) => {
            const isOpen = path.startsWith(href);
            return <Link key={href} href={href} aria-current={isOpen ? "page" : undefined} className={cn("flex items-center border-b-2 pt-0.5 text-sm font-semibold max-sm:h-11", isOpen ? "border-brand text-ink" : "border-transparent text-ink-soft hover:text-ink")}>{say(label)}</Link>;
          })}
        </nav>
        <div className="ms-auto flex items-center gap-2">
          <LanguageSwitch />
          <Dropdown label="Account menu" triggerClass="grid size-10 place-items-center rounded-full bg-brand-tint text-[0.8125rem] font-bold text-brand hover:bg-brand/18" trigger={initials(user)}>
            {(close) => (
              <>
                <div className="border-b border-line px-3 pt-1 pb-2.5"><p className="font-semibold">{fullName(user)}</p><p className="text-[0.8125rem] text-ink-soft">{say("Product owner")}</p></div>
                <Link role="menuitem" href="/account" onClick={close} className={`${menuItemClass} mt-1`}>{say("My profile")}</Link>
                <button type="button" role="menuitem" disabled={logout.isPending} onClick={() => logout.mutate()} className={menuItemClass}>{say("Sign out")}</button>
              </>
            )}
          </Dropdown>
        </div>
      </div>
    </header>
  );
}
