import { cn } from "@/utils/cn";

// A clinic cross built from three rooms, with one round light that marks "here".
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" className={cn("size-8", className)} aria-hidden>
      <path d="M6 0h4v10H0V6a6 6 0 0 1 6-6Z" fill="currentColor" /><path d="M0 11h10v9H6a6 6 0 0 1-6-6Z" fill="#8fb9c9" />
      <path d="M11 11h9v3a6 6 0 0 1-6 6h-3Z" fill="currentColor" /><circle cx="15.5" cy="4.5" r="4.5" fill="var(--color-now)" />
    </svg>
  );
}

export const Logo = ({ className }: { className?: string }) => (
  <span className={cn("flex items-center gap-3 text-xl font-bold tracking-tight", className)}><LogoMark /> Tendwell</span>
);
