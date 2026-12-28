import type { Metadata } from "next";
import { CatalogsScreen } from "@/features/catalogs/components/catalogs-screen";

export const metadata: Metadata = { title: "Clinic lists" };

export default function Page() {
  return <CatalogsScreen />;
}
