import type { Metadata } from "next";
import { ResetPasswordForm } from "@/features/auth/components/password-reset";

export const metadata: Metadata = { title: "Choose a password" };

export default function Page() {
  return <ResetPasswordForm />;
}
