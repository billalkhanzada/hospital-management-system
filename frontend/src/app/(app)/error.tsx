"use client";
import { Button } from "@/components/ui/button";

// Shows a way back when a screen crashes, instead of a blank page.
export default function ScreenError({ reset }: { reset: () => void }) {
  return (
    <div role="alert" className="py-20 text-center">
      <h1 className="text-xl font-bold">This screen stopped working</h1><p className="mt-2 mb-6 text-ink-soft">Your saved records are not affected.</p><Button onClick={reset}>Reload screen</Button>
    </div>
  );
}
