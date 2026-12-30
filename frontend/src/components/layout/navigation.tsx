"use client";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useId, useState } from "react";
import { ChevronDown } from "@/components/ui/icons";
import { Tooltip } from "@/components/ui/tooltip";
import { navigationFor, type NavItem } from "@/constants/navigation";
import { useCurrentUser } from "@/features/auth/hooks";
import { useText } from "@/i18n/use-text";
import { cn } from "@/utils/cn";

const isWithin = (path: string, href: string): boolean => path === href || path.startsWith(`${href}/`);

// Picks the most specific child, so /billing/services does not also mark /billing.
const activeChild = (path: string, item: NavItem): string | undefined =>
  item.children?.filter((child) => isWithin(path, child.href)).sort((a, b) => b.href.length - a.href.length)[0]?.href;

type NavigationProps = { layout: "list" | "icons" | "row" | "dock"; side?: "start" | "end"; onNavigate?: () => void };

export function Navigation({ layout, side = "start", onNavigate }: NavigationProps) {
  const { say } = useText();
  const items = navigationFor(useCurrentUser());
  const groups = [...new Set(items.map((item) => item.group))];
  const mark = useId();
  const isColumn = layout === "list" || layout === "icons";
  return (
    <nav aria-label="Main" className={cn("min-w-0 grow", isColumn ? "overflow-y-auto px-3 pb-3 [scrollbar-width:none]" : "flex flex-wrap gap-1", layout === "dock" && "justify-center")}>
      {groups.map((group) => (
        <div key={group} className={cn(!isColumn && "contents", layout === "icons" && group && "mt-2 border-t border-menu-line pt-2")}>
          {layout === "list" && group && <p className="px-2.5 pt-4 pb-1 text-xs text-menu-soft">{say(group)}</p>}
          <ul aria-label={group ? say(group) : undefined} className={isColumn ? "space-y-0.5" : "contents"}>
            {items.filter((item) => item.group === group).map((item) => <NavEntry key={item.href} {...{ item, layout, side, mark, onNavigate }} />)}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function NavEntry({ item, layout, side, mark, onNavigate }: NavigationProps & { item: NavItem; mark: string }) {
  const path = usePathname();
  const { say } = useText();
  const isActive = isWithin(path, item.href) || Boolean(activeChild(path, item));
  // null means "follow the current page" until the person opens or closes the group.
  const [opened, setOpened] = useState<boolean | null>(null);
  const children = item.children ?? [];
  const isOpen = layout === "list" && children.length > 1 && (opened ?? isActive);
  const current = activeChild(path, item);
  const Icon = item.icon;
  const isIconOnly = layout === "icons" || layout === "dock";
  const link = (
    <Link
      href={item.href} onClick={onNavigate} aria-label={isIconOnly ? say(item.label) : undefined} aria-current={isActive && !isOpen ? "page" : undefined}
      className={cn("relative flex grow items-center gap-3 rounded-control text-sm font-medium transition-colors focus-visible:-outline-offset-2", layout === "dock" ? "size-11 justify-center" : "h-9.5 px-2.5", isActive ? "text-menu-on" : "text-menu-soft hover:bg-menu-raised hover:text-menu-ink")}
    >
      {isActive && <m.span layoutId={mark} className="absolute inset-0 rounded-control bg-menu-raised" aria-hidden />}
      <Icon weight={isActive ? "fill" : "regular"} className="relative size-5 shrink-0" aria-hidden />
      {!isIconOnly && <span className="relative truncate">{say(item.label)}</span>}
    </Link>
  );
  return (
    <li>
      {isIconOnly ? <Tooltip text={say(item.label)} side={layout === "dock" ? "above" : side === "end" ? "start" : "end"}>{link}</Tooltip> : (
        <div className="relative flex">
          {link}
          {layout === "list" && children.length > 1 && (
            <button type="button" aria-expanded={isOpen} aria-label={`${isOpen ? "Close" : "Open"} ${item.label} menu`} onClick={() => setOpened(!isOpen)} className="absolute top-0.75 end-1 grid size-8 place-items-center rounded-control text-menu-soft hover:bg-menu-raised hover:text-menu-ink">
              <ChevronDown className={cn("size-3.5 transition-transform duration-200", isOpen && "rotate-180")} aria-hidden />
            </button>
          )}
        </div>
      )}
      <AnimatePresence initial={false}>
        {isOpen && (
          <m.ul initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.18 }} className="ms-5 overflow-hidden border-s border-menu-line ps-3">
            {children.map((child) => (
              <li key={child.href} className="py-px">
                <Link href={child.href} onClick={onNavigate} aria-current={child.href === current ? "page" : undefined} className={cn("flex h-9 items-center rounded-control px-3 text-sm focus-visible:-outline-offset-2", child.href === current ? "font-semibold text-menu-on" : "text-menu-soft hover:bg-menu-raised hover:text-menu-ink")}>{say(child.label)}</Link>
              </li>
            ))}
          </m.ul>
        )}
      </AnimatePresence>
    </li>
  );
}
