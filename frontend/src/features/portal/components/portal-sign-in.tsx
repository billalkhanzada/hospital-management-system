"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import * as Yup from "yup";
import { AppForm } from "@/components/forms/app-form";
import { TextField } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { KEYS } from "@/constants/query-keys";
import { ClinicFrame } from "@/features/public/components/clinic-frame";
import { fetchClinicPage } from "@/features/public/service";
import { useText } from "@/i18n/use-text";
import { useUiStore } from "@/stores/ui-store";
import { requestCode, signInWithCode } from "../service";

const contactSchema = Yup.object({ clinic: Yup.string().trim().required("Clinic code is required"), contact: Yup.string().trim().matches(/^([^\s@]+@[^\s@]+\.[^\s@]+|\+?[0-9 ()-]{9,20})$/, "Enter an email address or phone number").required("Email or phone is required") });
const codeSchema = Yup.object({ code: Yup.string().trim().matches(/^\d{6}$/, "Enter the 6 digits").required("Code is required") });

// Patients sign in with a one-time code, so they never need a password.
export function PortalSignIn() {
  const { say } = useText();
  const fromAddress = useSearchParams().get("clinic");
  const { portalClinic, setPortalClinic } = useUiStore();
  const queryClient = useQueryClient();
  const clinic = fromAddress ?? portalClinic ?? "";
  const [sentTo, setSentTo] = useState<{ clinic: string; contact: string } | null>(null);
  useEffect(() => { if (fromAddress) setPortalClinic(fromAddress); }, [fromAddress, setPortalClinic]);
  const { data: page } = useQuery({ queryKey: [KEYS.public, "clinic", clinic], queryFn: () => fetchClinicPage(clinic), enabled: Boolean(clinic) });
  return (
    <ClinicFrame name={page?.name ?? "Patient portal"} brandColor={page?.brandColor ?? "#12506b"} logoSlug={page?.hasLogo ? page.slug : null}>
      <div className="mx-auto max-w-sm py-6">
        <h1 className="text-2xl font-bold tracking-tight">{say("Patient portal")}</h1>
        {sentTo ? (
          <>
            <p className="mt-1 mb-6 text-ink-soft">{say(sentTo.contact.includes("@") ? "If this contact is registered, a code is on its way to" : "Enter the code that the clinic sent you on WhatsApp for")} <span dir="ltr">{sentTo.contact}</span></p>
            <AppForm key="code" initialValues={{ code: "" }} schema={codeSchema} onSubmit={async ({ code }) => { await signInWithCode({ ...sentTo, code }); await queryClient.resetQueries({ queryKey: [KEYS.portal] }); }}>
              {(form) => <><TextField name="code" label="6-digit code" required inputMode="numeric" autoComplete="one-time-code" maxLength={6} /><Button type="submit" isLoading={form.isSubmitting} className="w-full">Sign in</Button><Button variant="quiet" className="w-full" onClick={() => setSentTo(null)}>Use another contact</Button></>}
            </AppForm>
          </>
        ) : (
          <>
            <p className="mt-1 mb-6 text-ink-soft">{say("See your appointments, forms, documents and messages.")}</p>
            <AppForm key={`contact-${clinic}`} initialValues={{ clinic, contact: "" }} schema={contactSchema} onSubmit={async (values) => { await requestCode(values); setPortalClinic(values.clinic); setSentTo(values); }}>
              {(form) => <>{!clinic && <TextField name="clinic" label="Clinic code" required hint="It is at the end of the clinic's web page address" />}<TextField name="contact" label="Email or phone" required hint="We email you a code. For a phone number, ask the clinic to send you one on WhatsApp." autoComplete="username" /><Button type="submit" isLoading={form.isSubmitting} className="w-full">Continue</Button></>}
            </AppForm>
          </>
        )}
      </div>
    </ClinicFrame>
  );
}
