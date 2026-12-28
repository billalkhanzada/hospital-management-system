import type { Metadata } from "next";
import { EncounterWorkspace } from "@/features/encounters/components/encounter-workspace";

export const metadata: Metadata = { title: "Visit" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <EncounterWorkspace id={id} />;
}
