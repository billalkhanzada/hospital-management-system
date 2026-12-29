import type { Metadata } from "next";
import { VisitTypesScreen } from "@/features/visit-types/components/visit-types-screen";

export const metadata: Metadata = { title: "Visit types and rooms" };

export default function Page() {
  return <VisitTypesScreen />;
}
