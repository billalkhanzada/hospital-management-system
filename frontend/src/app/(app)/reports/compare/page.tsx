import type { Metadata } from "next";
import { CompareScreen } from "@/features/reports/components/compare-screen";

export const metadata: Metadata = { title: "Compare locations" };

export default function Page() {
  return <CompareScreen />;
}
