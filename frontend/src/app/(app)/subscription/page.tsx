import type { Metadata } from "next";
import { SubscriptionScreen } from "@/features/platform/components/subscription-screen";

export const metadata: Metadata = { title: "Subscription" };

export default function Page() {
  return <SubscriptionScreen />;
}
