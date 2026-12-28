import type { Metadata } from "next";
import { DisplayScreen } from "@/features/public/components/display-screen";

export const metadata: Metadata = { title: "Waiting room" };

export default function Page() {
  return <DisplayScreen />;
}
