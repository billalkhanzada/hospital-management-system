"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { navigationFor } from "@/constants/navigation";
import { useCurrentUser } from "@/features/auth/hooks";
import { useText } from "@/i18n/use-text";
import { cn } from "@/utils/cn";

// Shows sub-pages above the content while the collapsed sidebar hides them.
export function SectionNav() {
  const { say } = useText();
  const path = usePathname();
  const user = useCurrentUser();
  const links = navigationFor(user).find((item) => [item, ...(item.children ?? [])].some(({ href }) => path === href || path.startsWith(`${href}/`)))?.children ?? [];
  if (links.length < 2) return null;
  return (
    <nav aria-label="Section" className="no-print mb-6 hidden w-fit max-w-full flex-wrap gap-1 rounded-[0.8rem] bg-ink/5 p-1 shadow-well lg:flex">
      {links.map((link) => <Link key={link.href} href={link.href} aria-current={path === link.href ? "page" : undefined} className={cn("rounded-control px-3.5 py-1.5 text-sm font-semibold", path === link.href ? "bg-surface shadow-key-plain" : "text-ink-soft hover:text-ink")}>{say(link.label)}</Link>)}
    </nav>
  );
}
