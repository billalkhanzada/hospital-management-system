import type { Metadata } from "next";
import { ExpensesScreen } from "@/features/finance/components/expenses-screen";

export const metadata: Metadata = { title: "Expenses" };

export default function Page() {
  return <ExpensesScreen />;
}
