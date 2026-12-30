import type { Metadata } from "next";
import { ClinicScreen } from "@/features/platform/components/clinic-screen";

export const metadata: Metadata = { title: "Clinic" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <ClinicScreen id={(await params).id} />;
}
