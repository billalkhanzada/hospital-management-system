import type { Metadata } from "next";
import { EditClinicScreen } from "@/features/platform/components/edit-clinic-screen";

export const metadata: Metadata = { title: "Edit clinic" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <EditClinicScreen id={(await params).id} />;
}
