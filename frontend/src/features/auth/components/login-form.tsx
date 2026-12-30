"use client";
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { AppForm } from "@/components/forms/app-form";
import { TextField } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { useText } from "@/i18n/use-text";
import { toApiError } from "@/lib/api";
import { HOME, IS_OWNER_SITE } from "@/lib/site";
import { loginSchema } from "../schema";
import { login } from "../service";

// Allows only paths inside this app after sign-in.
const safePath = (next: string | null): string => (next && /^\/(?![/\\])/.test(next) ? next : HOME);

export function LoginForm() {
  const params = useSearchParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { say } = useText();
  const [needsCode, setNeedsCode] = useState(false);
  const signIn = async ({ code, ...values }: { email: string; password: string; code: string }): Promise<void> => {
    try {
      await login({ ...values, ...(code.trim() && { code: code.trim() }) });
    } catch (error) {
      if (toApiError(error).code === "TWO_FACTOR_REQUIRED") setNeedsCode(true);
      throw error;
    }
    queryClient.clear();
    router.replace(safePath(params.get("next")));
  };
  return (
    <>
      <h1 className="text-2xl font-bold tracking-tight">{say("Sign in")}</h1>
      <p className="mt-1 mb-6 text-ink-soft">{say(params.get("expired") ? "Your session ended. Sign in to continue." : IS_OWNER_SITE ? "Use your product owner account." : "Use your clinic account.")}</p>
      <AppForm initialValues={{ email: "", password: "", code: "" }} schema={loginSchema} onSubmit={signIn}>
        {(form) => (
          <>
            <TextField name="email" label="Email" type="email" autoComplete="username" required />
            <TextField name="password" label="Password" type="password" autoComplete="current-password" required />
            {needsCode && <TextField name="code" label="Code from your app" autoComplete="one-time-code" hint="Or one of your recovery codes" />}
            <Button type="submit" isLoading={form.isSubmitting} className="w-full">Sign in</Button>
            <p className="text-center text-sm"><Link href="/forgot-password" className="font-semibold text-brand hover:underline">{say("Forgot password?")}</Link></p>
            {!IS_OWNER_SITE && <p className="border-t border-line pt-4 text-center text-sm text-ink-soft">{say("New clinic?")} <Link href="/signup" className="font-semibold text-brand hover:underline">{say("Start a free trial")}</Link></p>}
          </>
        )}
      </AppForm>
    </>
  );
}
