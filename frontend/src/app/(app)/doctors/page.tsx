import type { Metadata } from "next";
import { DoctorsScreen } from "@/features/doctors/components/doctors-screen";

export const metadata: Metadata = { title: "Doctors" };

export default function Page() {
  return <DoctorsScreen />;
}
