import type { Metadata } from "next";
import { PlatformScreen } from "@/features/platform/components/platform-screen";

export const metadata: Metadata = { title: "Clinic groups" };

export default function Page() {
  return <PlatformScreen />;
}
