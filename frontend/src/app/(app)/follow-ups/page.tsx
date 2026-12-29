import type { Metadata } from "next";
import { FollowUpsScreen } from "@/features/follow-ups/components/follow-ups-screen";

export const metadata: Metadata = { title: "Follow-ups" };

export default function Page() {
  return <FollowUpsScreen />;
}
