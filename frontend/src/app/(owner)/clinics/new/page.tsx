import type { Metadata } from "next";
import { NewClinicScreen } from "@/features/platform/components/new-clinic-screen";

export const metadata: Metadata = { title: "New clinic" };

export default function Page() {
  return <NewClinicScreen />;
}
