import type { Metadata } from "next";
import { IntakeScreen } from "@/features/patients/components/intake-screen";

export const metadata: Metadata = { title: "Intake forms" };

export default function Page() {
  return <IntakeScreen />;
}
