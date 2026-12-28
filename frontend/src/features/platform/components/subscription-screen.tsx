"use client";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Facts, PageHeader, Panel } from "@/components/ui/panel";
import { QueryView } from "@/components/ui/states";
import { KEYS } from "@/constants/query-keys";
import { useSave } from "@/hooks/use-save";
import { useText } from "@/i18n/use-text";
import { formatDay, formatMoney } from "@/utils/format";
import { CLINIC_LABELS, CLINIC_TONES, fetchSubscription, openBillingPage, startSubscription } from "../service";

const leaveTo = ({ url }: { url: string }): void => window.location.assign(url);

// The clinic's own plan with the platform.
export function SubscriptionScreen() {
  const { say } = useText();
  const hasPaid = useSearchParams().get("paid") === "1";
  const query = useQuery({ queryKey: [KEYS.subscription], queryFn: fetchSubscription });
  const start = useSave({ save: startSubscription, refresh: [] });
  const manage = useSave({ save: openBillingPage, refresh: [] });
  return (
    <>
      <PageHeader title="Subscription" />
      {hasPaid && <p role="status" className="mb-5 rounded-control bg-good-tint px-4 py-3 text-good">{say("Thank you. Your plan starts as soon as the payment is confirmed.")}</p>}
      <QueryView query={query}>
        {(data) => {
          const current = data.plans.find((plan) => plan.key === data.planKey);
          return (
            <div className="space-y-5">
              <Panel title="Your plan" actions={data.hasBilling && <Button size="sm" variant="secondary" isLoading={manage.isPending} onClick={() => manage.mutate(undefined, { onSuccess: leaveTo })}>Card and receipts</Button>}>
                <Facts className="sm:grid-cols-4" items={[["Status", <Badge key="status" tone={CLINIC_TONES[data.status]}>{CLINIC_LABELS[data.status]}</Badge>], ["Plan", current?.name ?? data.planKey ?? "None yet"], ["Staff accounts", `${data.usage.staff}${current ? ` / ${current.maxStaff}` : ""}`], ["Locations", `${data.usage.locations}${current ? ` / ${current.maxLocations}` : ""}`], ...(data.status === "TRIAL" && data.trialEndsAt ? [["Trial ends", formatDay(data.trialEndsAt)] as [string, string]] : [])]} />
              </Panel>
              {!data.canPayOnline && <p className="rounded-control bg-warn-tint px-4 py-3 text-warn">{say("Online payment for plans is not connected yet. Contact us to start or change a plan.")}</p>}
              <ul className="grid gap-5 md:grid-cols-3">
                {data.plans.map((plan) => (
                  <li key={plan.key} className="flex flex-col rounded-panel border border-line bg-surface p-5">
                    <h2 className="font-bold">{plan.name}</h2>
                    <p className="mt-1 text-2xl font-bold tracking-tight">{formatMoney(plan.monthlyPrice, plan.currency)} <span className="text-sm font-normal text-ink-soft">{say("a month")}</span></p>
                    <p className="mt-3 text-ink-soft">{plan.maxStaff} {say("staff accounts")}</p><p className="text-ink-soft">{plan.maxLocations} {say("locations")}</p>
                    <div className="mt-5">{plan.key === data.planKey && data.status === "ACTIVE" ? <Badge tone="good">Your plan</Badge> : data.canPayOnline && !data.hasBilling && <Button size="sm" isLoading={start.isPending && start.variables === plan.key} aria-label={`Choose ${plan.name}`} onClick={() => start.mutate(plan.key, { onSuccess: leaveTo })}>Choose plan</Button>}</div>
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
