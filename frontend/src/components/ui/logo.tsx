import { cn } from "@/utils/cn";

// Two mint leaves that open like raised arms, with a round light as the head of a person.
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="2.5 2 27 27" className={cn("size-8 shrink-0", className)} aria-hidden>
      <path d="M16 28C6 24 3 17 4 8c8 0 12 5 12 12Z" fill="currentColor" /><path d="M16 28c10-4 13-11 12-20-8 0-12 5-12 12Z" fill="#2fa08a" /><circle cx="16" cy="6.6" r="3.2" fill="var(--color-now)" />
    </svg>
  );
}

export const Logo = ({ className }: { className?: string }) => (
  <span dir="ltr" className={cn("flex items-center gap-2.5 text-[1.4rem] font-bold tracking-[-0.03em]", className)}><LogoMark className="text-menu-on" /> Caremint</span>
);
