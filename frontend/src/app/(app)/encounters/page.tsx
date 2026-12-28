import type { Metadata } from "next";
import { EncountersScreen } from "@/features/encounters/components/encounters-screen";

export const metadata: Metadata = { title: "Visits" };

export default function Page() {
  return <EncountersScreen />;
}
