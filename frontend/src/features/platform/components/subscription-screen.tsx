"use client";
import { useQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Facts, PageHeader, Panel } from "@/components/ui/panel";
import { QueryView } from "@/components/ui/states";
import { KEYS } from "@/constants/query-keys";
import { useText } from "@/i18n/use-text";
import { formatDay, formatMoney } from "@/utils/format";
import { CLINIC_LABELS, CLINIC_TONES, fetchSubscription } from "../service";

// The clinic's own plan with the platform.
export function SubscriptionScreen() {
  const { say } = useText();
  const query = useQuery({ queryKey: [KEYS.subscription], queryFn: fetchSubscription });
  return (
    <>
      <PageHeader title="Subscription" />
      <QueryView query={query}>
        {(data) => {
          const current = data.plans.find((plan) => plan.key === data.planKey);
          return (
            <div className="space-y-5">
              <Panel title="Your plan">
                <Facts className="sm:grid-cols-4" items={[["Status", <Badge key="status" tone={CLINIC_TONES[data.status]}>{CLINIC_LABELS[data.status]}</Badge>], ["Plan", current?.name ?? data.planKey ?? "None yet"], ["Staff accounts", `${data.usage.staff}${current ? ` / ${current.maxStaff}` : ""}`], ["Locations", `${data.usage.locations}${current ? ` / ${current.maxLocations}` : ""}`], ...(data.status === "TRIAL" && data.trialEndsAt ? [["Trial ends", formatDay(data.trialEndsAt)] as [string, string]] : [])]} />
              </Panel>
              <p className="rounded-control bg-brand-tint px-4 py-3">{say("Contact us to start or change a plan.")}</p>
              <ul className="grid gap-5 md:grid-cols-3">
                {data.plans.map((plan) => (
                  <li key={plan.key} className="flex flex-col rounded-panel border border-line bg-surface p-5">
                    <h2 className="font-bold">{plan.name}</h2>
                    <p className="mt-1 text-2xl font-bold tracking-tight">{formatMoney(plan.monthlyPrice, plan.currency)} <span className="text-sm font-normal text-ink-soft">{say("a month")}</span></p>
                    <p className="mt-3 text-ink-soft">{plan.maxStaff} {say("staff accounts")}</p><p className="text-ink-soft">{plan.maxLocations} {say("locations")}</p>
                    {plan.key === data.planKey && data.status === "ACTIVE" && <div className="mt-5"><Badge tone="good">Your plan</Badge></div>}
                  </li>
                ))}
              </ul>
            </div>
          );
        }}
      </QueryView>
    </>
  );
}
