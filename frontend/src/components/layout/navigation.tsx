"use client";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useId, useState, type CSSProperties } from "react";
import { ChevronDown } from "@/components/ui/icons";
import { Tooltip } from "@/components/ui/tooltip";
import { navigationFor, TONES, type NavItem } from "@/constants/navigation";
import { useCurrentUser } from "@/features/auth/hooks";
import { useText } from "@/i18n/use-text";
import { cn } from "@/utils/cn";

const isWithin = (path: string, href: string): boolean => path === href || path.startsWith(`${href}/`);

// Picks the most specific child, so /billing/services does not also mark /billing.
const activeChild = (path: string, item: NavItem): string | undefined =>
  item.children?.filter((child) => isWithin(path, child.href)).sort((a, b) => b.href.length - a.href.length)[0]?.href;

type NavigationProps = { layout: "list" | "icons" | "row" | "dock"; side?: "start" | "end"; onNavigate?: () => void };

export function Navigation({ layout, side = "start", onNavigate }: NavigationProps) {
  const items = navigationFor(useCurrentUser());
  const mark = useId();
  return (
    <nav aria-label="Main" className={cn("min-w-0 grow", (layout === "list" || layout === "icons") && "px-3 py-1", layout === "list" && "overflow-y-auto [scrollbar-width:thin]", layout === "icons" && "overflow-y-auto [scrollbar-width:none]")}>
      <ul className={layout === "row" ? "flex flex-wrap gap-1" : layout === "dock" ? "flex flex-wrap justify-center gap-1" : "space-y-0.5"}>{items.map((item) => <NavEntry key={item.href} {...{ item, layout, side, mark, onNavigate }} />)}</ul>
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
      className={cn("group/nav focus-on-deep relative flex grow items-center gap-2.5 rounded-control text-sm font-medium", layout === "dock" ? "h-13 px-1.5" : "h-10", layout === "row" ? "ps-1.5 pe-3" : layout !== "dock" && "px-2", isActive ? "text-menu-ink" : "text-menu-soft hover:text-menu-ink")}
    >
      {isActive && <m.span layoutId={mark} className="absolute inset-0 rounded-control bg-menu-raised shadow-[inset_0_1px_0_rgb(255_255_255/0.14)]" aria-hidden />}
      <span style={{ "--tile": isActive ? "var(--color-now)" : TONES[item.tone] } as CSSProperties} className={cn("tile relative transition-transform duration-200 ease-spring group-hover/nav:-translate-y-0.5", layout === "dock" ? "size-10 group-hover/nav:scale-110" : "size-7", isActive ? "text-on-now" : "text-white")}><Icon className={layout === "dock" ? "size-6" : "size-4.5"} aria-hidden /></span>
      {!isIconOnly && <span className="relative truncate">{say(item.label)}</span>}
    </Link>
  );
  return (
    <li>
      {isIconOnly ? <Tooltip text={say(item.label)} side={layout === "dock" ? "above" : side === "end" ? "start" : "end"}>{link}</Tooltip> : (
        <div className="relative flex">
          {link}
          {layout === "list" && children.length > 1 && (
            <button type="button" aria-expanded={isOpen} aria-label={`${isOpen ? "Close" : "Open"} ${item.label} menu`} onClick={() => setOpened(!isOpen)} className="focus-on-deep absolute top-1 end-1 grid size-8 place-items-center rounded-control text-menu-soft hover:bg-menu-raised hover:text-menu-ink">
              <ChevronDown className={cn("size-3.5 transition-transform duration-200", isOpen && "rotate-180")} aria-hidden />
            </button>
          )}
        </div>
      )}
      <AnimatePresence initial={false}>
        {isOpen && (
          <m.ul initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.18 }} className="ms-[1.3rem] overflow-hidden border-s border-menu-line ps-3">
            {children.map((child) => (
              <li key={child.href} className="py-px">
                <Link href={child.href} onClick={onNavigate} aria-current={child.href === current ? "page" : undefined} className={cn("focus-on-deep flex h-9 items-center rounded-control px-3 text-sm focus-visible:-outline-offset-2", child.href === current ? "font-semibold text-menu-ink" : "text-menu-soft hover:bg-menu-raised hover:text-menu-ink")}>{say(child.label)}</Link>
              </li>
            ))}
          </m.ul>
        )}
      </AnimatePresence>
    </li>
  );
}
