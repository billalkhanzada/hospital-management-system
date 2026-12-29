import type { Metadata } from "next";
import { BillingChecksScreen } from "@/features/billing-checks/components/billing-checks-screen";

export const metadata: Metadata = { title: "Billing check" };

export default function Page() {
  return <BillingChecksScreen />;
}
