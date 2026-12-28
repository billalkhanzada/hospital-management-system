import type { Metadata } from "next";
import { LabsScreen } from "@/features/labs/components/labs-screen";

export const metadata: Metadata = { title: "Lab orders" };

export default function Page() {
  return <LabsScreen />;
}
