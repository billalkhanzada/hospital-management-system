import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible, IBM_Plex_Sans, Lexend, Noto_Naskh_Arabic, Schibsted_Grotesk } from "next/font/google";
import type { ReactNode } from "react";
import { Providers } from "@/components/layout/providers";
import { FIRST_PAINT } from "@/features/preferences/options";
import { IS_OWNER_SITE } from "@/lib/site";
import "./globals.css";

const appFont = Schibsted_Grotesk({ subsets: ["latin"], variable: "--font-app", display: "swap" });

const urduFont = Noto_Naskh_Arabic({ subsets: ["arabic"], variable: "--font-urdu", display: "swap", preload: false });

// These load only for people who choose them.
const hyperlegible = Atkinson_Hyperlegible({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-hyperlegible", display: "swap", preload: false });
const lexend = Lexend({ subsets: ["latin"], variable: "--font-lexend", display: "swap", preload: false });
const plex = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-plex", display: "swap", preload: false });

const PRODUCT = IS_OWNER_SITE ? "Caremint Owner" : "Caremint";
export const metadata: Metadata = { appleWebApp: { capable: true, title: PRODUCT }, icons: { icon: "/icon.svg", apple: "/app-icon-192.png" }, title: { default: PRODUCT, template: `%s | ${PRODUCT}` }, description: "Clinic management for every branch", robots: { index: false, follow: false } };
export const viewport: Viewport = { themeColor: "#f7f9fa" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={[appFont, urduFont, hyperlegible, lexend, plex].map((font) => font.variable).join(" ")}>
      <head><script dangerouslySetInnerHTML={{ __html: FIRST_PAINT }} /></head>
      <body><Providers>{children}</Providers></body>
    </html>
  );
}
