"use client";
import { LoaderCircle } from "@/components/ui/icons";
import Link from "next/link";
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";
import { useText } from "@/i18n/use-text";
import { cn } from "@/utils/cn";

const VARIANTS = {
  primary: "bg-brand text-on-brand shadow-key hover:brightness-110 active:shadow-pressed",
  secondary: "bg-surface text-ink shadow-key-plain hover:bg-canvas active:shadow-pressed",
  quiet: "text-ink-soft hover:bg-ink/5 hover:text-ink",
  danger: "bg-bad text-on-bad shadow-key hover:brightness-110 active:shadow-pressed",
} as const;
const SIZES = { md: "h-10 px-4 text-sm", sm: "h-8 px-3 text-[0.8125rem] pointer-coarse:h-10", icon: "size-10" } as const;

type Look = { variant?: keyof typeof VARIANTS; size?: keyof typeof SIZES };

const classesFor = ({ variant = "primary", size = "md" }: Look, extra?: string): string =>
  cn("inline-flex shrink-0 items-center justify-center gap-2 rounded-control font-semibold whitespace-nowrap transition-[background-color,box-shadow,filter,transform] duration-150 active:translate-y-px disabled:pointer-events-none disabled:opacity-55", VARIANTS[variant], SIZES[size], extra);

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & Look & { isLoading?: boolean };

export function Button({ variant, size, isLoading, disabled, className, children, type = "button", "aria-label": name, title, ...props }: ButtonProps) {
  const { say, show } = useText();
  return (
    <button type={type} disabled={disabled || isLoading} aria-busy={isLoading || undefined} aria-label={name && say(name)} title={title && say(title)} className={classesFor({ variant, size }, className)} {...props}>
      {isLoading && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
      {show(children)}
    </button>
  );
}

export function ButtonLink({ href, variant, size, className, children }: Look & { href: string; className?: string; children: ReactNode }) {
  const { show } = useText();
  return <Link href={href} className={classesFor({ variant, size }, className)}>{show(children)}</Link>;
}

// A link to another site or a printable page. It opens in its own tab.
export function ButtonAnchor({ variant, size, className, children, "aria-label": name, ...props }: AnchorHTMLAttributes<HTMLAnchorElement> & Look) {
  const { say, show } = useText();
  return <a target="_blank" rel="noopener noreferrer" aria-label={name && say(name)} className={classesFor({ variant, size }, className)} {...props}>{show(children)}</a>;
}
