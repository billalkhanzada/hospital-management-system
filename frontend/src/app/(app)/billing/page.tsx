import type { Metadata } from "next";
import { InvoicesScreen } from "@/features/billing/components/invoices-screen";

export const metadata: Metadata = { title: "Invoices" };

export default function Page() {
  return <InvoicesScreen />;
}
