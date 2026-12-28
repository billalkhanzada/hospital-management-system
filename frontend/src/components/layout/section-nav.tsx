"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAVIGATION } from "@/constants/navigation";
import { usePermissions } from "@/features/auth/hooks";
import { cn } from "@/utils/cn";

// Shows sub-pages above the content while the collapsed sidebar hides them.
export function SectionNav() {
  const path = usePathname();
  const { can } = usePermissions();
  const links = NAVIGATION.find((item) => path === item.href || path.startsWith(`${item.href}/`))?.children?.filter((child) => !child.permission || can(child.permission)) ?? [];
  if (links.length < 2) return null;
  return (
    <nav aria-label="Section" className="no-print mb-6 hidden gap-6 border-b border-line lg:flex">
      {links.map((link) => <Link key={link.href} href={link.href} aria-current={path === link.href ? "page" : undefined} className={cn("-mb-px border-b-2 pb-2.5 text-sm font-semibold", path === link.href ? "border-brand" : "border-transparent text-ink-soft hover:text-ink")}>{link.label}</Link>)}
    </nav>
  );
}
