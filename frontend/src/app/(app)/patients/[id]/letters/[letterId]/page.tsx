import type { Metadata } from "next";
import { LetterPaper } from "@/features/charts/components/letter-paper";

export const metadata: Metadata = { title: "Letter" };

export default async function Page({ params }: { params: Promise<{ id: string; letterId: string }> }) {
  const { id, letterId } = await params;
  return <LetterPaper patientId={id} id={letterId} />;
}
