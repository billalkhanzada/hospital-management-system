import type { Metadata } from "next";
import { ClaimsScreen } from "@/features/finance/components/claims-screen";

export const metadata: Metadata = { title: "Insurance claims" };

export default function Page() {
  return <ClaimsScreen />;
}
