import type { Metadata } from "next";
import { PrescriptionPaper } from "@/features/prescriptions/components/prescription-paper";

export const metadata: Metadata = { title: "Prescription" };

export default async function Page({ params }: { params: Promise<{ id: string; prescriptionId: string }> }) {
  const { id, prescriptionId } = await params;
  return <PrescriptionPaper encounterId={id} id={prescriptionId} />;
}
