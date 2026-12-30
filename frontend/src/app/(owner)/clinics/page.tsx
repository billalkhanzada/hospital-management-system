import type { Metadata } from "next";
import { ClinicsScreen } from "@/features/platform/components/clinics-screen";

export const metadata: Metadata = { title: "Clinics" };

export default function Page() {
  return <ClinicsScreen />;
}
