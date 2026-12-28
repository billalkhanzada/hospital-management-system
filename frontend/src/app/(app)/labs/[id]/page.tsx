import type { Metadata } from "next";
import { LabOrderDetail } from "@/features/labs/components/lab-order-detail";

export const metadata: Metadata = { title: "Lab order" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <LabOrderDetail id={(await params).id} />;
}
