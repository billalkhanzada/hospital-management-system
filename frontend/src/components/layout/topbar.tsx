"use client";
import { Check, ChevronDown, LogOut, MapPin, Menu, UserRound } from "lucide-react";
import Link from "next/link";
import { Dropdown, menuItemClass } from "@/components/ui/dropdown";
import { useActiveLocation, useCurrentUser, useLogout } from "@/features/auth/hooks";
import { LanguageSwitch } from "@/i18n/language-switch";
import { useText } from "@/i18n/use-text";
import { NotificationBell } from "@/features/notifications/components/notification-bell";
import { useUiStore } from "@/stores/ui-store";
import { fullName, initials } from "@/utils/format";

function LocationSwitcher() {
  const { say } = useText();
  const { location, locations } = useActiveLocation();
  const setLocationId = useUiStore((state) => state.setLocationId);
  const choices = locations.length > 1 ? [{ id: null, name: "All my locations" }, ...locations] : locations;
  return (
    <Dropdown
      label={`Change location, now ${location?.name ?? "all my locations"}`} align="left" triggerClass="flex h-10 max-w-52 items-center gap-2 rounded-control px-2.5 text-sm font-semibold hover:bg-canvas sm:max-w-72"
      trigger={<><MapPin className="size-4 shrink-0 text-brand" aria-hidden /><span className="truncate">{location?.name ?? say("All my locations")}</span><ChevronDown className="size-4 shrink-0 text-ink-faint" aria-hidden /></>}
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

function AccountMenu() {
  const { say } = useText();
  const user = useCurrentUser();
  const logout = useLogout();
  return (
    <Dropdown label="Account menu" triggerClass="grid size-10 place-items-center rounded-full bg-deep text-[0.8125rem] font-bold text-white" trigger={initials(user)}>
      {(close) => (
        <>
          <div className="border-b border-line px-3 pt-1 pb-2.5"><p className="font-semibold">{fullName(user)}</p><p className="text-[0.8125rem] text-ink-soft">{user.roles.join(", ")}</p></div>
          <Link role="menuitem" href="/profile" onClick={close} className={`${menuItemClass} mt-1`}><UserRound className="size-4" aria-hidden /> {say("My profile")}</Link>
          <button type="button" role="menuitem" disabled={logout.isPending} onClick={() => logout.mutate()} className={menuItemClass}><LogOut className="size-4" aria-hidden /> {say("Sign out")}</button>
        </>
      )}
    </Dropdown>
  );
}

export function Topbar() {
  const { isDrawerOpen, setDrawerOpen } = useUiStore();
  return (
    <header className="no-print sticky top-0 z-10 flex h-16 items-center justify-between gap-2 border-b border-line bg-surface px-3 sm:px-6">
      <div className="flex min-w-0 items-center gap-1">
        <button type="button" aria-label="Open menu" aria-expanded={isDrawerOpen} onClick={() => setDrawerOpen(true)} className="grid size-11 place-items-center rounded-control hover:bg-canvas lg:hidden"><Menu className="size-5" aria-hidden /></button>
        <LocationSwitcher />
      </div>
      <div className="flex items-center gap-1 sm:gap-2"><LanguageSwitch /><NotificationBell /><AccountMenu /></div>
    </header>
  );
}
