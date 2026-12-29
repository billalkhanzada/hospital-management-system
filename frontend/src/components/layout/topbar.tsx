"use client";
import { Check, ChevronDown, LogOut, MapPin, Menu, Paint, UserRound } from "@/components/ui/icons";
import Link from "next/link";
import { Dropdown, menuItemClass } from "@/components/ui/dropdown";
import { useActiveLocation, useCurrentUser, useLogout } from "@/features/auth/hooks";
import { LanguageSwitch } from "@/i18n/language-switch";
import { useText } from "@/i18n/use-text";
import { NotificationBell } from "@/features/notifications/components/notification-bell";
import type { Preferences } from "@/features/preferences/options";
import { useUiStore } from "@/stores/ui-store";
import { cn } from "@/utils/cn";
import { fullName, initials } from "@/utils/format";

type Place = { isAtBottom: boolean };
const keyClass = "rounded-control bg-surface shadow-key-plain transition-[box-shadow,background-color] hover:bg-canvas active:shadow-pressed";

function LocationSwitcher({ isAtBottom }: Place) {
  const { say } = useText();
  const { location, locations } = useActiveLocation();
  const setLocationId = useUiStore((state) => state.setLocationId);
  const choices = locations.length > 1 ? [{ id: null, name: "All my locations" }, ...locations] : locations;
  return (
    <Dropdown
      label={`Change location, now ${location?.name ?? "all my locations"}`} align="left" isUpward={isAtBottom} triggerClass={`flex h-10 max-w-44 items-center gap-2 px-3 text-sm font-semibold sm:max-w-72 ${keyClass}`}
      trigger={<><MapPin className="size-5 shrink-0 text-brand" aria-hidden /><span className="truncate">{location?.name ?? say("All my locations")}</span><ChevronDown className="size-3.5 shrink-0 text-ink-faint" aria-hidden /></>}
    >
      {(close) => choices.map((choice) => {
        const isChosen = choice.id === (location?.id ?? null);
        return (
          <button key={choice.id ?? "all"} type="button" role="menuitemradio" aria-checked={isChosen} onClick={() => { setLocationId(choice.id); close(); }} className={menuItemClass}>
            <Check className={isChosen ? "size-4 text-brand" : "size-4 opacity-0"} aria-hidden />{say(choice.name)}
          </button>
        );
      })}
    </Dropdown>
  );
}

function AccountMenu({ isAtBottom }: Place) {
  const { say } = useText();
  const user = useCurrentUser();
  const logout = useLogout();
  return (
    <Dropdown label="Account menu" isUpward={isAtBottom} triggerClass="tile size-10 text-[0.8125rem] font-bold text-on-brand [--tile:var(--color-brand)]" trigger={initials(user)}>
      {(close) => (
        <>
          <div className="border-b border-line px-3 pt-1 pb-2.5"><p className="font-semibold">{fullName(user)}</p><p className="text-[0.8125rem] text-ink-soft">{user.roles.join(", ")}</p></div>
          <Link role="menuitem" href="/profile" onClick={close} className={`${menuItemClass} mt-1`}><UserRound className="size-4.5" aria-hidden /> {say("My profile")}</Link>
          <Link role="menuitem" href="/preferences" onClick={close} className={menuItemClass}><Paint className="size-4.5" aria-hidden /> {say("Display and sound")}</Link>
          <button type="button" role="menuitem" disabled={logout.isPending} onClick={() => logout.mutate()} className={menuItemClass}><LogOut className="size-4.5" aria-hidden /> {say("Sign out")}</button>
        </>
      )}
    </Dropdown>
  );
}

// Stays in view while the page scrolls, above or below the content.
export function Topbar({ isAtBottom, menu }: Place & { menu: Preferences["menu"] }) {
  const { isDrawerOpen, setDrawerOpen } = useUiStore();
  return (
    <header className={cn("no-print sticky z-10 px-3 py-3 sm:px-6 lg:px-8", isAtBottom ? "order-2 bottom-0" : "top-0", isAtBottom && menu === "bottom" && "lg:bottom-19")}>
      {/* Content fades out behind the bar instead of being cut by a line. */}
      <div className={cn("pointer-events-none absolute inset-x-0 -z-10 h-20", isAtBottom && menu === "bottom" && "lg:-bottom-19 lg:h-39", isAtBottom ? "bottom-0 bg-linear-to-t" : "top-0 bg-linear-to-b", "from-canvas from-70% to-transparent")} aria-hidden />
      <div className="mx-auto flex max-w-[86rem] lg:max-w-[82rem] items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <button type="button" aria-label="Open menu" aria-expanded={isDrawerOpen} onClick={() => setDrawerOpen(true)} className={`grid size-10 shrink-0 place-items-center pointer-coarse:size-11 lg:hidden ${keyClass}`}><Menu className="size-5" aria-hidden /></button>
          <LocationSwitcher isAtBottom={isAtBottom} />
        </div>
        <div className="flex items-center gap-1.5 sm:gap-2"><LanguageSwitch /><NotificationBell className={keyClass} /><AccountMenu isAtBottom={isAtBottom} /></div>
      </div>
    </header>
  );
}
