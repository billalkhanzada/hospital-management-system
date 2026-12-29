import type { Metadata } from "next";
import { PreferencesScreen } from "@/features/preferences/components/preferences-screen";

export const metadata: Metadata = { title: "Display and sound" };

export default function PreferencesPage() {
  return <PreferencesScreen />;
}
