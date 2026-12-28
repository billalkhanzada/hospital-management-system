import type { Metadata } from "next";
import { AppointmentLinkScreen } from "@/features/public/components/appointment-link";

export const metadata: Metadata = { title: "Your appointment" };

export default function Page() {
  return <AppointmentLinkScreen />;
}
