import type { Metadata } from "next";
import { Suspense } from "react";
import { PortalScreen } from "@/features/portal/components/portal-screen";

export const metadata: Metadata = { title: "Patient portal" };

export default function Page() {
  return <Suspense><PortalScreen /></Suspense>;
}
