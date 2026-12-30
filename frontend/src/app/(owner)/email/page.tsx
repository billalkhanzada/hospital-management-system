import type { Metadata } from "next";
import { EmailScreen } from "@/features/platform/components/email-screen";

export const metadata: Metadata = { title: "Email" };

export default function Page() {
  return <EmailScreen />;
}
