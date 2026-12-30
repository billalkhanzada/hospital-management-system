"use client";
import { ButtonLink } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { useCurrentUser } from "@/features/auth/hooks";
import { useText } from "@/i18n/use-text";

const STEPS = [
  { title: "Add your first branch", about: "Its address, phone and opening hours. All branches are equal, so add them in any order.", href: "/locations", action: "Add a branch" },
  { title: "Check your logo and brand color", about: "Every branch, invoice and prescription uses them.", href: "/settings", action: "Open settings" },
  { title: "Invite your team", about: "Doctors, front desk and nurses get their own account by email.", href: "/staff", action: "Invite staff" },
] as const;

// The first things to do in a new clinic. It disappears once a branch exists.
export function SetupSteps() {
  const { say } = useText();
  const { locations, permissions } = useCurrentUser();
  if (locations.length || !permissions.includes("locations.manage")) return null;
  return (
    <Panel title="Set up your clinic" className="mb-5">
      <ol className="divide-y divide-line">
        {STEPS.map((step, index) => (
          <li key={step.href} className="flex flex-wrap items-center gap-x-4 gap-y-3 py-4 first:pt-0 last:pb-0">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-tint text-sm font-bold text-brand" aria-hidden>{index + 1}</span>
            <div className="min-w-0 flex-1 basis-56"><p className="font-semibold">{say(step.title)}</p><p className="text-sm text-ink-soft">{say(step.about)}</p></div>
            <ButtonLink href={step.href} size="sm" variant={index === 0 ? "primary" : "secondary"}>{step.action}</ButtonLink>
          </li>
        ))}
      </ol>
    </Panel>
  );
}
