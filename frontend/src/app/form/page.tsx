import type { Metadata } from "next";
import { FormLinkScreen } from "@/features/public/components/form-link";

export const metadata: Metadata = { title: "Clinic form" };

export default function Page() {
  return <FormLinkScreen />;
}
