import type { Metadata } from "next";
import { SecureMessagesScreen } from "@/features/secure-messages/components/secure-messages-screen";

export const metadata: Metadata = { title: "Portal messages" };

export default function Page() {
  return <SecureMessagesScreen />;
}
