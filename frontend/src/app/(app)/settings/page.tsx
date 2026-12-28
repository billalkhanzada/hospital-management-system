import type { Metadata } from "next";
import { SettingsScreen } from "@/features/settings/components/settings-screen";

export const metadata: Metadata = { title: "Clinic settings" };

export default function Page() {
  return <SettingsScreen />;
}
