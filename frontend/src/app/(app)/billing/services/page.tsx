import type { Metadata } from "next";
import { ServicesScreen } from "@/features/billing/components/services-screen";

export const metadata: Metadata = { title: "Services" };

export default function Page() {
  return <ServicesScreen />;
}
