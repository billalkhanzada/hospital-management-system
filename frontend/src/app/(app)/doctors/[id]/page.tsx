import type { Metadata } from "next";
import { DoctorProfileScreen } from "@/features/doctors/components/doctor-profile";

export const metadata: Metadata = { title: "Doctor" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <DoctorProfileScreen id={id} />;
}
