"use client";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { AppForm } from "@/components/forms/app-form";
import { SelectField, TextField } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { KEYS } from "@/constants/query-keys";
import { CURRENCIES, TIMEZONES } from "@/constants/timezones";
import { useText } from "@/i18n/use-text";
import { formatMoney } from "@/utils/format";
import { signupSchema } from "../schema";
import { fetchPlans, signUp } from "../service";

// Opens a new clinic with a free trial. The first person sets a password from the email.
export function SignupForm() {
  const { say } = useText();
  const [sentTo, setSentTo] = useState<string | null>(null);
  const { data: plans = [] } = useQuery({ queryKey: [KEYS.public, "plans"], queryFn: fetchPlans });
  if (sentTo) return <div role="status"><h1 className="text-2xl font-bold">{say("Check your email")}</h1><p className="mt-2 text-ink-soft">{say("We sent a link to choose your password to")} {sentTo}</p></div>;
  const initialValues = { clinicName: "", firstName: "", lastName: "", email: "", timezone: "Asia/Karachi", currency: "PKR" };
  return (
    <>
      <h1 className="text-2xl font-bold tracking-tight">{say("Start your clinic")}</h1>
      <p className="mt-1 mb-6 text-ink-soft">{say("14 days free. No card needed.")}</p>
      <AppForm initialValues={initialValues} schema={signupSchema} onSubmit={async (values) => { await signUp(values); setSentTo(values.email); }}>
        {(form) => (
          <>
            <TextField name="clinicName" label="Clinic name" required autoComplete="organization" />
            <div className="grid gap-4 sm:grid-cols-2"><TextField name="firstName" label="First name" required autoComplete="given-name" /><TextField name="lastName" label="Last name" required autoComplete="family-name" /></div>
            <TextField name="email" label="Email" type="email" required autoComplete="email" />
            <SelectField name="timezone" label="Timezone" required options={TIMEZONES} /><SelectField name="currency" label="Currency" required options={CURRENCIES} />
            <Button type="submit" isLoading={form.isSubmitting} className="w-full">Start free trial</Button>
          </>
        )}
      </AppForm>
      {plans.length > 0 && (
        <section className="mt-8 border-t border-line pt-5">
          <h2 className="font-bold">{say("After the trial")}</h2>
          <ul className="mt-2 space-y-1.5 text-sm">{plans.map((plan) => <li key={plan.key} className="flex justify-between gap-4"><span><strong>{plan.name}</strong>, {plan.maxStaff} {say("staff")}, {plan.maxLocations} {say("locations")}</span><span className="whitespace-nowrap">{formatMoney(plan.monthlyPrice, plan.currency)} {say("a month")}</span></li>)}</ul>
        </section>
      )}
      <p className="mt-6 text-center text-sm">{say("Already have an account?")} <Link href="/login" className="font-semibold text-brand hover:underline">{say("Sign in")}</Link></p>
    </>
  );
}
