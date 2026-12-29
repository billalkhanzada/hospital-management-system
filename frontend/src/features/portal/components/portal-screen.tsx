"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { ErrorState, SkeletonRows } from "@/components/ui/states";
import { Tabs } from "@/components/ui/tabs";
import { KEYS } from "@/constants/query-keys";
import { ClinicFrame } from "@/features/public/components/clinic-frame";
import { useSave } from "@/hooks/use-save";
import { useText } from "@/i18n/use-text";
import { toApiError } from "@/lib/api";
import { fullName } from "@/utils/format";
import { fetchPortalHome, signOut } from "../service";
import type { PortalHome } from "../types";
import { PortalAppointments } from "./portal-appointments";
import { PortalBills } from "./portal-bills";
import { PortalDocuments } from "./portal-documents";
import { PortalForms } from "./portal-forms";
import { PortalMessages } from "./portal-messages";
import { PortalHealthView } from "./portal-health";
import { PortalSignIn } from "./portal-sign-in";

// The patient's own area. The API decides which records belong to the signed-in family.
export function PortalScreen() {
  const query = useQuery({ queryKey: [KEYS.portal, "me"], queryFn: fetchPortalHome });
  if (query.isPending) return <SkeletonRows />;
  if (query.isError && toApiError(query.error).status === 401) return <PortalSignIn />;
  if (query.isError) return <main className="grid min-h-dvh place-items-center"><ErrorState error={query.error} onRetry={() => void query.refetch()} /></main>;
  return <Home home={query.data} />;
}

type TabId = "appointments" | "health" | "bills" | "forms" | "documents" | "messages";
const TABS: { id: TabId; label: string }[] = [{ id: "appointments", label: "Appointments" }, { id: "health", label: "Medicines and results" }, { id: "bills", label: "Bills" }, { id: "forms", label: "Forms" }, { id: "documents", label: "Documents" }, { id: "messages", label: "Messages" }];

function Home({ home }: { home: PortalHome }) {
  const { say } = useText();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<TabId>("appointments");
  const [patientId, setPatientId] = useState(home.patients[0]?.id ?? "");
  // Clearing the cache keeps health data away from the next person on this device.
  const leave = useSave({ save: signOut, refresh: [] });
  const props = { home, patientId };
  return (
    <ClinicFrame name={home.clinic.name} brandColor={home.clinic.brandColor} labels={home.clinic.labels} isWide actions={<Button variant="quiet" className="text-on-brand hover:bg-white/15 hover:text-on-brand" isLoading={leave.isPending} onClick={() => leave.mutate(undefined, { onSuccess: () => queryClient.resetQueries() })}>Sign out</Button>}>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-2xl font-bold tracking-tight">{fullName(home.patients.find((item) => item.id === patientId) ?? { firstName: say("Your"), lastName: say("records") })}</h1>
        {home.patients.length > 1 && <label className="text-sm font-semibold">{say("Family member")}<Select value={patientId} onChange={(event) => setPatientId(event.target.value)} options={home.patients.map((item) => ({ value: item.id, label: fullName(item) }))} className="mt-1.5 w-60 font-normal" /></label>}
      </div>
      <Tabs label="Patient portal" tabs={TABS} active={tab} onChange={setTab}>
        {tab === "appointments" && <PortalAppointments {...props} />}
        {tab === "health" && <PortalHealthView {...props} />}
        {tab === "bills" && <PortalBills {...props} />}
        {tab === "forms" && <PortalForms {...props} />}
        {tab === "documents" && <PortalDocuments {...props} />}
        {tab === "messages" && <PortalMessages {...props} />}
      </Tabs>
    </ClinicFrame>
  );
}
