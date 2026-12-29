import type { ReactNode } from "react";
import { Logo } from "@/components/ui/logo";
import { LanguageSwitch } from "@/i18n/language-switch";
import { Say } from "@/i18n/say";

// The side panel draws one clinic day per row, the same idea as the dashboard.
const ROWS = [[[4, 12], [20, 9], [38, 14], [66, 10]], [[10, 10], [28, 16], [52, 8], [74, 14]], [[2, 8], [16, 14], [44, 10], [60, 18]], [[8, 18], [34, 8], [50, 12], [80, 12]], [[14, 9], [30, 12], [58, 14], [84, 8]]] as const;

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="grid min-h-dvh bg-surface lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="flex flex-col">
        <div className="bg-deep px-6 py-4 lg:hidden"><Logo /></div>
        <LanguageSwitch className="mx-3 mt-3 self-end" />
        <div className="m-auto w-full max-w-sm px-6 py-12">{children}</div>
      </div>
      <div className="relative hidden flex-col justify-between overflow-hidden bg-deep p-12 lg:flex">
        <Logo />
        <div className="relative -me-12 space-y-3" aria-hidden>
          {ROWS.map((row, index) => (
            <div key={index} className="relative h-11 rounded-s-control bg-white/5">
              {row.map(([left, width]) => <span key={left} style={{ left: `${left}%`, width: `${width}%` }} className={`absolute inset-y-1.5 rounded ${left + width <= 47 ? "bg-white/25" : "bg-[#8fb9c9]"}`} />)}
            </div>
          ))}
          <span className="absolute -inset-y-4 start-[47%] w-0.5 bg-now" />
        </div>
        <p className="max-w-md text-3xl leading-snug font-bold tracking-tight text-balance text-white"><Say text="See the whole clinic day, at every location." /></p>
      </div>
    </main>
  );
}
