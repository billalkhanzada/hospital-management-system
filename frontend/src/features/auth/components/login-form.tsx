"use client";
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AppForm } from "@/components/forms/app-form";
import { TextField } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { loginSchema } from "../schema";
import { login } from "../service";

// Allows only paths inside this app after sign-in.
const safePath = (next: string | null): string => (next && /^\/(?![/\\])/.test(next) ? next : "/dashboard");

export function LoginForm() {
  const params = useSearchParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const signIn = async (values: { email: string; password: string }): Promise<void> => {
    await login(values);
    queryClient.clear();
    router.replace(safePath(params.get("next")));
  };
  return (
    <>
      <h1 className="text-2xl font-bold tracking-tight">Sign in</h1>
      <p className="mt-1 mb-6 text-ink-soft">{params.get("expired") ? "Your session ended. Sign in to continue." : "Use your clinic account."}</p>
      <AppForm initialValues={{ email: "", password: "" }} schema={loginSchema} onSubmit={signIn}>
        {(form) => (
          <>
            <TextField name="email" label="Email" type="email" autoComplete="username" required />
            <TextField name="password" label="Password" type="password" autoComplete="current-password" required />
            <Button type="submit" isLoading={form.isSubmitting} className="w-full">Sign in</Button>
            <p className="text-center text-sm"><Link href="/forgot-password" className="font-semibold text-brand hover:underline">Forgot password?</Link></p>
          </>
        )}
      </AppForm>
    </>
  );
}
