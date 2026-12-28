import type { Metadata } from "next";
import { SignupForm } from "@/features/public/components/signup-form";

export const metadata: Metadata = { title: "Start your clinic" };

export default function Page() {
  return <SignupForm />;
}
