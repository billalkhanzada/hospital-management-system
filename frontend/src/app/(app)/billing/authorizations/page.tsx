import type { Metadata } from "next";
import { AuthorizationsScreen } from "@/features/authorizations/components/authorizations-screen";

export const metadata: Metadata = { title: "Insurance approvals" };

export default function Page() {
  return <AuthorizationsScreen />;
}
