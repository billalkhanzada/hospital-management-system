"use client";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { PageHeader } from "@/components/ui/panel";
import { QueryView } from "@/components/ui/states";
import { SPECIALTY_LABELS } from "@/constants/labels";
import { KEYS } from "@/constants/query-keys";
import { usePermissions } from "@/features/auth/hooks";
import { OrderList } from "@/features/care-orders/components/orders-screen";
import { BodyChartPanel, LetterButton } from "@/features/charts/components/visit-charts";
import { DiagnosesPanel, TreatmentPlansPanel } from "@/features/clinical-records/components/assessment-panels";
import { AddendaPanel, NotesPanel } from "@/features/clinical-records/components/notes-panels";
import { VitalsPanel } from "@/features/clinical-records/components/vitals-panel";
import { LabOrdersPanel } from "@/features/labs/components/labs-screen";
import { AllergyNotice } from "@/features/patients/components/patient-history";
import { VisitPrescriptions } from "@/features/prescriptions/components/visit-prescriptions";
import { VisitForms } from "@/features/specialty-forms/components/visit-forms";
import { StockUsePanel } from "@/features/stock/components/stock-use-panel";
import { useText } from "@/i18n/use-text";
import { useSave } from "@/hooks/use-save";
import { ageFrom, formatDateTime, fullName } from "@/utils/format";
import { fetchEncounter, signEncounter } from "../service";
import type { Encounter } from "../types";
import { CodesPanel } from "./codes-panel";
import { EncounterStatusBadge } from "./encounter-table";

export function EncounterWorkspace({ id }: { id: string }) {
  const query = useQuery({ queryKey: [KEYS.encounters, id], queryFn: () => fetchEncounter(id), placeholderData: undefined, refetchOnWindowFocus: false });
  return <QueryView query={query}>{(encounter) => <Workspace encounter={encounter} />}</QueryView>;
}

// Everything recorded during one visit. Each panel saves on its own.
function Workspace({ encounter }: { encounter: Encounter }) {
  const { say } = useText();
  const { can } = usePermissions();
  const [isSigning, setIsSigning] = useState(false);
  const [hasUnsavedNotes, setHasUnsavedNotes] = useState(false);
  // Keeps unsaved text on screen even when a newer version arrives.
  const [shownVersion, setShownVersion] = useState(encounter.version);
  if (!hasUnsavedNotes && shownVersion !== encounter.version) setShownVersion(encounter.version);
  const sign = useSave({ save: signEncounter, refresh: [KEYS.encounters, KEYS.appointments, KEYS.tasks, KEYS.billingChecks, KEYS.dashboard], success: "Visit signed" });
  const { patient, doctor, location } = encounter;
  const isOpen = encounter.status === "OPEN";
  const canEdit = isOpen && can("encounters.update");
  const panel = { encounter, canEdit };
  return (
    <>
      <PageHeader
        title={fullName(patient)}
        description={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Link href={`/patients/${patient.id}`} className="font-semibold text-brand hover:underline">{patient.patientNumber}</Link>
            <span>{ageFrom(patient.dateOfBirth)}{" "}{say("years")}</span><span>{say(SPECIALTY_LABELS[encounter.specialty])}{" "}{say("with Dr.")}{" "}{fullName(doctor)}</span><span>{location.name}, {formatDateTime(encounter.startedAt, location.timezone)}</span><EncounterStatusBadge status={encounter.status} />
          </span>
        }
        actions={<>{can("encounters.update") && <LetterButton encounter={encounter} />}{isOpen && can("encounters.sign") && encounter.canSign && <Button disabled={!encounter.notes || hasUnsavedNotes} title={hasUnsavedNotes ? "Save your notes first" : encounter.notes ? undefined : "Write notes first"} onClick={() => setIsSigning(true)}>Sign visit</Button>}</>}
      />
      <AllergyNotice patientId={patient.id} />
      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="space-y-5">
          <NotesPanel key={shownVersion} {...panel} onDirtyChange={setHasUnsavedNotes} />
          {!isOpen && <AddendaPanel encounter={encounter} canAdd={can("encounters.update")} />}
          <VisitForms {...panel} />
        </div>
        <div className="space-y-5">
          <VitalsPanel {...panel} /><DiagnosesPanel {...panel} /><CodesPanel encounter={encounter} canEdit={canEdit} /><TreatmentPlansPanel {...panel} />
          {can("prescriptions.view") && <VisitPrescriptions encounter={encounter} canEdit={isOpen && can("prescriptions.create")} />}
          {can("labs.view") && <LabOrdersPanel patient={patient} encounterId={encounter.id} locationId={encounter.locationId} canOrder={isOpen && can("labs.manage")} />}
          <OrderList filter={{ encounterId: encounter.id }} adding={{ patientId: patient.id, encounterId: encounter.id, locationId: encounter.locationId }} />
          <BodyChartPanel {...panel} />
          {can("inventory.view") && <StockUsePanel patientId={patient.id} visit={encounter} canAdd={canEdit} />}
        </div>
      </div>
      {isSigning && (
        <ConfirmDialog title="Sign this visit?" confirmLabel="Sign visit" isLoading={sign.isPending} onClose={() => setIsSigning(false)} onConfirm={() => sign.mutate(encounter.id, { onSettled: () => setIsSigning(false) })}>
          Signing locks the notes, vitals, diagnoses and forms. Later corrections are added as an addendum.
        </ConfirmDialog>
      )}
    </>
  );
}
