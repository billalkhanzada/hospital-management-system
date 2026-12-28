import type { Metadata } from "next";
import { TransfersScreen } from "@/features/finance/components/transfers-screen";

export const metadata: Metadata = { title: "Wallet transfers" };

export default function Page() {
  return <TransfersScreen />;
}
