import type { Metadata } from "next";
import { OrdersScreen } from "@/features/care-orders/components/orders-screen";

export const metadata: Metadata = { title: "Orders and referrals" };

export default function Page() {
  return <OrdersScreen />;
}
