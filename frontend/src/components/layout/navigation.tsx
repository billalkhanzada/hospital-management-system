"use client";
import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Tooltip } from "@/components/ui/tooltip";
import { navigationFor, type NavItem } from "@/constants/navigation";
import { useCurrentUser } from "@/features/auth/hooks";
import { useText } from "@/i18n/use-text";
import { cn } from "@/utils/cn";

const isWithin = (path: string, href: string): boolean => path === href || path.startsWith(`${href}/`);

// Picks the most specific child, so /billing/services does not also mark /billing.
const activeChild = (path: string, item: NavItem): string | undefined =>
  item.children?.filter((child) => isWithin(path, child.href)).sort((a, b) => b.href.length - a.href.length)[0]?.href;

type NavigationProps = { isCollapsed?: boolean; onNavigate?: () => void };

export function Navigation({ isCollapsed = false, onNavigate }: NavigationProps) {
  const items = navigationFor(useCurrentUser());
  return (
    <nav aria-label="Main" className={cn("grow px-3 py-2", !isCollapsed && "overflow-y-auto")}>
      <ul className="space-y-0.5">{items.map((item) => <NavEntry key={item.href} {...{ item, isCollapsed, onNavigate }} />)}</ul>
    </nav>
  );
}

function NavEntry({ item, isCollapsed, onNavigate }: { item: NavItem } & Required<Pick<NavigationProps, "isCollapsed">> & Pick<NavigationProps, "onNavigate">) {
  const path = usePathname();
  const { say } = useText();
  const isActive = isWithin(path, item.href) || Boolean(activeChild(path, item));
  // null means "follow the current page" until the person opens or closes the group.
  const [opened, setOpened] = useState<boolean | null>(null);
  const children = item.children ?? [];
  const isOpen = !isCollapsed && children.length > 1 && (opened ?? isActive);
  const current = activeChild(path, item);
  const Icon = item.icon;
  const link = (
    <Link
      href={item.href} onClick={onNavigate} aria-label={isCollapsed ? say(item.label) : undefined} aria-current={isActive && !isOpen ? "page" : undefined}
      className={cn("focus-on-deep relative flex h-10 grow items-center gap-3 rounded-control px-3 text-sm font-medium transition-colors", isActive ? "bg-deep-raised text-white" : "text-white/75 hover:bg-white/8 hover:text-white")}
    >
      {isActive && <span className="absolute inset-y-2 -start-3 w-1 rounded-e bg-now" aria-hidden />}
      <Icon className="size-[1.125rem] shrink-0" strokeWidth={1.8} aria-hidden />
      {!isCollapsed && <span className="truncate">{say(item.label)}</span>}
    </Link>
  );
  return (
    <li>
      {isCollapsed ? <Tooltip text={say(item.label)}>{link}</Tooltip> : (
        <div className="relative flex">
          {link}
          {children.length > 1 && (
            <button type="button" aria-expanded={isOpen} aria-label={`${isOpen ? "Close" : "Open"} ${item.label} menu`} onClick={() => setOpened(!isOpen)} className="focus-on-deep absolute top-1 end-1 grid size-8 place-items-center rounded-control text-white/70 hover:bg-white/10 hover:text-white">
              <ChevronDown className={cn("size-4 transition-transform", isOpen && "rotate-180")} aria-hidden />
            </button>
          )}
        </div>
      )}
      {isOpen && (
        <ul className="my-1 ms-[1.3rem] space-y-0.5 border-s border-white/20 ps-3">
          {children.map((child) => (
            <li key={child.href}>
              <Link href={child.href} onClick={onNavigate} aria-current={child.href === current ? "page" : undefined} className={cn("focus-on-deep flex h-9 items-center rounded-control px-3 text-sm", child.href === current ? "font-semibold text-white" : "text-white/70 hover:bg-white/8 hover:text-white")}>{say(child.label)}</Link>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
