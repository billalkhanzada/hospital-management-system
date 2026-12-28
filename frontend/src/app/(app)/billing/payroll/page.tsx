import type { Metadata } from "next";
import { PayrollScreen } from "@/features/finance/components/payroll-screen";

export const metadata: Metadata = { title: "Payroll" };

export default function Page() {
  return <PayrollScreen />;
}
