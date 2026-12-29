import type { Metadata, Viewport } from "next";
import { Schibsted_Grotesk } from "next/font/google";
import type { ReactNode } from "react";
import { Providers } from "@/components/layout/providers";
import "./globals.css";

const appFont = Schibsted_Grotesk({ subsets: ["latin"], variable: "--font-app", display: "swap" });

export const metadata: Metadata = { appleWebApp: { capable: true, title: "Tendwell" }, icons: { icon: "/icon.svg", apple: "/app-icon-192.png" }, title: { default: "Tendwell", template: "%s | Tendwell" }, description: "Clinic management for every location", robots: { index: false, follow: false } };
export const viewport: Viewport = { themeColor: "#0f2f3f" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={appFont.variable}>
      <body><Providers>{children}</Providers></body>
    </html>
  );
}
