"use client";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { AppForm } from "@/components/forms/app-form";
import { FormActions } from "@/components/forms/fields";
import { Button, ButtonLink } from "@/components/ui/button";
import { PageHeader, Panel } from "@/components/ui/panel";
import { QueryView } from "@/components/ui/states";
import { KEYS } from "@/constants/query-keys";
import { logoUrl } from "@/features/public/service";
import { useSave } from "@/hooks/use-save";
import { detailsSchema } from "../schema";
import { fetchClinic, saveClinicDetails, type ClinicDetail } from "../service";
import { ClinicFields, EMPTY_DETAILS } from "./clinic-fields";

const TEXTS = ["name", "licenseNumber", "taxNumber", "phone", "whatsapp", "email", "website", "address", "city", "brandColor", "timezone", "currency", "phoneCode"] as const;

export function EditClinicScreen({ id }: { id: string }) {
  const query = useQuery({ queryKey: [KEYS.platform, "clinic", id], queryFn: () => fetchClinic(id), refetchOnWindowFocus: false });
  return <><PageHeader title="Edit clinic" /><Panel><QueryView query={query}>{(clinic) => <EditForm key={clinic.id} clinic={clinic} />}</QueryView></Panel></>;
}

function EditForm({ clinic }: { clinic: ClinicDetail }) {
  const router = useRouter();
  const start = { ...EMPTY_DETAILS, logoPreview: "", ...Object.fromEntries(TEXTS.map((key) => [key, clinic[key] ?? ""])) };
  const save = useSave({ save: ({ logo, logoPreview, ...details }: typeof start) => saveClinicDetails(clinic.id, details, logoPreview ? logo : null), refresh: [KEYS.platform], success: "Clinic saved", showError: false });
  return (
    <AppForm initialValues={start} schema={detailsSchema} onSubmit={async (values) => { await save.mutateAsync(values); router.push(`/clinics/${clinic.id}`); }} className="space-y-0">
      {(form) => <><ClinicFields currentLogo={clinic.hasLogo ? logoUrl(clinic.slug) : undefined} /><div className="border-t border-line pt-3"><FormActions><ButtonLink href={`/clinics/${clinic.id}`} variant="secondary">Go back</ButtonLink><Button type="submit" isLoading={form.isSubmitting} disabled={!form.dirty}>Save clinic</Button></FormActions></div></>}
    </AppForm>
  );
}
