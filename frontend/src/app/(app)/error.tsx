"use client";
import { useText } from "@/i18n/use-text";
import { Button } from "@/components/ui/button";

// Shows a way back when a screen crashes, instead of a blank page.
export default function ScreenError({ reset }: { reset: () => void }) {
  const { say } = useText();
  return (
    <div role="alert" className="py-20 text-center">
      <h1 className="text-xl font-bold">{say("This screen stopped working")}</h1><p className="mt-2 mb-6 text-ink-soft">{say("Your saved records are not affected.")}</p><Button onClick={reset}>Reload screen</Button>
    </div>
  );
}
