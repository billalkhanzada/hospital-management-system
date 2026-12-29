import type { Metadata } from "next";
import { SignupLoader } from "@/features/public/components/signup-loader";

export const metadata: Metadata = { title: "Start your clinic" };

export default function Page() {
  return <SignupLoader />;
}
