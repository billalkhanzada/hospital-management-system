"use client";
import type { ReactNode } from "react";
import { LanguageSwitch } from "@/i18n/language-switch";
import { useClinicLabels, type Labels } from "@/i18n/labels";
import { brandStyle } from "@/utils/brand";
import { cn } from "@/utils/cn";
import { logoUrl } from "../service";

type ClinicFrameProps = { name: string; brandColor: string; labels?: Labels | null; logoSlug?: string | null; actions?: ReactNode; isWide?: boolean; children: ReactNode };

// The page around everything patients see. It carries the clinic's name, logo and color.
export function ClinicFrame({ name, brandColor, labels, logoSlug, actions, isWide, children }: ClinicFrameProps) {
  useClinicLabels(labels);
  const width = isWide ? "max-w-6xl" : "max-w-2xl";
  return (
    <div style={brandStyle(brandColor)} className="min-h-dvh bg-surface">
      <header className="no-print bg-brand text-on-brand">
        <div className={cn("mx-auto flex min-h-16 flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2 sm:px-6", width)}>
          <p className="flex min-w-0 items-center gap-3 text-lg font-bold">
            {/* eslint-disable-next-line @next/next/no-img-element -- the API serves the logo, so Next.js cannot resize it */}
            {logoSlug && <img src={logoUrl(logoSlug)} alt="" className="h-10 max-w-32 rounded bg-white object-contain p-1" />}
            <span className="truncate">{name}</span>
          </p>
          <div className="flex items-center gap-1">{actions}<LanguageSwitch className="hover:bg-white/15" /></div>
        </div>
      </header>
      <main id="main" className={cn("mx-auto px-4 py-8 sm:px-6", width)}>{children}</main>
    </div>
  );
}
