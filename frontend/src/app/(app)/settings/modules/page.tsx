import type { Metadata } from "next";
import { ModulesScreen } from "@/features/settings/components/modules-screen";

export const metadata: Metadata = { title: "Product parts" };

export default function Page() {
  return <ModulesScreen />;
}
