"use client";
import { ButtonLink } from "@/components/ui/button";
import { useText } from "@/i18n/use-text";
import { HOME, IS_OWNER_SITE } from "@/lib/site";

export default function NotFound() {
  const { say } = useText();
  return (
    <main className="grid min-h-dvh place-items-center p-6 text-center">
      <div><h1 className="text-2xl font-bold">{say("This page does not exist")}</h1><p className="mt-2 mb-6 text-ink-soft">{say("The link may be old or mistyped.")}</p><ButtonLink href={HOME}>{IS_OWNER_SITE ? "Go to clinics" : "Go to dashboard"}</ButtonLink></div>
    </main>
  );
}
