import { ButtonLink } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center p-6 text-center">
      <div><h1 className="text-2xl font-bold">This page does not exist</h1><p className="mt-2 mb-6 text-ink-soft">The link may be old or mistyped.</p><ButtonLink href="/dashboard">Go to dashboard</ButtonLink></div>
    </main>
  );
}
