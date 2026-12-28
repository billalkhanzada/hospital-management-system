import type { Metadata } from "next";
import { LabCasesScreen } from "@/features/labs/components/lab-cases-screen";

export const metadata: Metadata = { title: "Dental lab cases" };

export default function Page() {
  return <LabCasesScreen />;
}
