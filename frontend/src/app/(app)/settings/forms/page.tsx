import type { Metadata } from "next";
import { FormsScreen } from "@/features/specialty-forms/components/forms-screen";

export const metadata: Metadata = { title: "Specialty forms" };

export default function Page() {
  return <FormsScreen />;
}
