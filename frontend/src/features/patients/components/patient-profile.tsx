"use client";
import { useText } from "@/i18n/use-text";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Pagination } from "@/components/ui/pagination";
import { Facts, PageHeader, Panel } from "@/components/ui/panel";
import { EmptyState, QueryView } from "@/components/ui/states";
import { Tabs } from "@/components/ui/tabs";
import { KEYS } from "@/constants/query-keys";
import { PatientSummary } from "@/features/ai/components/patient-summary";
import { AppointmentDialog } from "@/features/appointments/components/appointment-dialog";
import { AppointmentTable } from "@/features/appointments/components/appointment-table";
import { BookingDialog } from "@/features/appointments/components/booking-form";
import { fetchAppointments } from "@/features/appointments/service";
import { usePermissions } from "@/features/auth/hooks";
import { InvoiceTable } from "@/features/billing/components/invoice-table";
import { fetchInvoices } from "@/features/billing/service";
import { CareTab } from "@/features/charts/components/care-tab";
import { PatientCharts } from "@/features/charts/components/patient-charts";
import { EncounterTable } from "@/features/encounters/components/encounter-table";
import { fetchEncounters } from "@/features/encounters/service";
import { PatientMoney } from "@/features/finance/components/patient-money";
import { WhatsappDialog } from "@/features/follow-ups/components/whatsapp";
import { useSave } from "@/hooks/use-save";
import type { Permission } from "@/types/api";
import { ageFrom, formatDay, fullName } from "@/utils/format";
import { fetchPatient, setArchived } from "../service";
import { CHANNEL_LABELS, GENDER_LABELS, LANGUAGE_LABELS, type Patient } from "../types";
import { FamilyPanel } from "./family-panel";
import { PatientDocuments } from "./patient-documents";
import { PatientFormDialog } from "./patient-form";
import { PatientForms } from "./patient-forms";
import { AllergyNotice, PatientHistory } from "./patient-history";

type TabId = "overview" | "history" | "charts" | "care" | "appointments" | "visits" | "documents" | "forms" | "billing";
const TABS: { id: TabId; label: string; permission: Permission }[] = [
  { id: "overview", label: "Overview", permission: "patients.view" }, { id: "history", label: "Medical history", permission: "encounters.view" }, { id: "charts", label: "Charts", permission: "encounters.view" }, { id: "care", label: "Care", permission: "encounters.view" }, { id: "appointments", label: "Appointments", permission: "appointments.view" },
  { id: "visits", label: "Visits", permission: "encounters.view" }, { id: "documents", label: "Documents", permission: "patients.documents" }, { id: "forms", label: "Forms", permission: "patients.view" }, { id: "billing", label: "Billing", permission: "billing.view" },
];

export function PatientProfile({ id }: { id: string }) {
  const query = useQuery({ queryKey: [KEYS.patients, id], queryFn: () => fetchPatient(id), placeholderData: undefined });
  return <QueryView query={query}>{(patient) => <Profile patient={patient} />}</QueryView>;
}

function Profile({ patient }: { patient: Patient }) {
  const { say } = useText();
  const { can } = usePermissions();
  const [tab, setTab] = useState<TabId>("overview");
  const [dialog, setDialog] = useState<"edit" | "book" | "archive" | "whatsapp" | null>(null);
  const isArchived = Boolean(patient.archivedAt);
  const archive = useSave({ save: setArchived, refresh: [KEYS.patients, KEYS.dashboard], success: isArchived ? "Patient restored" : "Patient archived" });
  const close = (): void => setDialog(null);
  const gender = GENDER_LABELS[patient.gender as keyof typeof GENDER_LABELS];
  return (
    <>
      <PageHeader
        title={fullName(patient)}
        description={<span className="flex flex-wrap items-center gap-x-3 gap-y-1">{patient.patientNumber}, {ageFrom(patient.dateOfBirth)}{" "}{say("years,")}{" "}{say(gender)} {isArchived && <Badge>Archived</Badge>}</span>}
        actions={
          <>
            {can("patients.archive") && <Button variant="quiet" onClick={() => setDialog("archive")}>{isArchived ? "Restore" : "Archive"}</Button>}
            {patient.messageChannel !== "NONE" && !isArchived && <Button variant="secondary" onClick={() => setDialog("whatsapp")}>WhatsApp</Button>}
            {can("patients.update") && !isArchived && <Button variant="secondary" onClick={() => setDialog("edit")}>Edit</Button>}
            {can("appointments.create") && !isArchived && <Button onClick={() => setDialog("book")}>Book appointment</Button>}
          </>
        }
      />
      <AllergyNotice patientId={patient.id} />
      <Tabs label="Patient record" tabs={TABS.filter((item) => can(item.permission))} active={tab} onChange={setTab}>
        {tab === "overview" && <Overview patient={patient} isArchived={isArchived} />}
        {tab === "history" && <PatientHistory patientId={patient.id} isArchived={isArchived} />}
        {tab === "charts" && <PatientCharts patientId={patient.id} isArchived={isArchived} />}
        {tab === "care" && <CareTab patient={patient} isArchived={isArchived} />}
        {tab === "forms" && <PatientForms patient={patient} isArchived={isArchived} />}
        {tab === "appointments" && <AppointmentHistory patientId={patient.id} />}
        {tab === "visits" && <VisitHistory patientId={patient.id} />}
        {tab === "documents" && <PatientDocuments patientId={patient.id} isArchived={isArchived} />}
        {tab === "billing" && <><PatientMoney patientId={patient.id} isArchived={isArchived} /><BillingHistory patientId={patient.id} /></>}
      </Tabs>
      {dialog === "edit" && <PatientFormDialog patient={patient} onClose={close} />}
      {dialog === "book" && <BookingDialog patient={patient} onClose={close} />}
      {dialog === "whatsapp" && <WhatsappDialog patient={patient} text={`Hello ${patient.firstName},\n`} onClose={close} />}
      {dialog === "archive" && (
        <ConfirmDialog title={isArchived ? "Restore this patient?" : "Archive this patient?"} confirmLabel={isArchived ? "Restore patient" : "Archive patient"} isDanger={!isArchived} isLoading={archive.isPending} onClose={close} onConfirm={() => archive.mutate({ id: patient.id, archived: !isArchived }, { onSuccess: close })}>
          {isArchived ? "The patient returns to the patient list and can be booked again." : "The patient leaves the patient list and cannot be booked. All records are kept."}
        </ConfirmDialog>
      )}
    </>
  );
}

function Overview({ patient, isArchived }: { patient: Patient; isArchived: boolean }) {
  const { say } = useText();
  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
      <Panel title="Contact"><Facts items={[["Phone", patient.phone], ["Email", patient.email], ["Address", [patient.address, patient.city].filter(Boolean).join(", ")], ["Home location", patient.location.name], ["Date of birth", formatDay(patient.dateOfBirth)], ["Blood group", patient.bloodGroup], ["Messages", `${say(CHANNEL_LABELS[patient.messageChannel])}, ${say(LANGUAGE_LABELS[patient.language])}`]]} /></Panel>
      <Panel title="Emergency contact"><Facts items={[["Name", patient.emergencyName], ["Relationship", patient.emergencyRelation], ["Phone", patient.emergencyPhone]]} /></Panel>
      <PatientSummary patientId={patient.id} /><FamilyPanel patient={patient} isArchived={isArchived} />
      <Panel title="Front desk notes"><p className="whitespace-pre-line">{patient.notes || <span className="text-ink-faint">{say("No notes")}</span>}</p></Panel>
    </div>
  );
}

function AppointmentHistory({ patientId }: { patientId: string }) {
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<string | null>(null);
  const params = { patientId, page, order: "desc" };
  const query = useQuery({ queryKey: [KEYS.appointments, params], queryFn: () => fetchAppointments(params) });
  return (
    <Panel flush>
      <QueryView query={query} isEmpty={(data) => !data.items.length} empty={<EmptyState title="No appointments yet" />}>{(data) => <><AppointmentTable rows={data.items} showDate showPatient={false} onOpen={setOpenId} /><Pagination data={data} onPage={setPage} /></>}</QueryView>
      {openId && <AppointmentDialog id={openId} onClose={() => setOpenId(null)} />}
    </Panel>
  );
}

function VisitHistory({ patientId }: { patientId: string }) {
  const [page, setPage] = useState(1);
  const query = useQuery({ queryKey: [KEYS.encounters, { patientId, page }], queryFn: () => fetchEncounters({ patientId, page }) });
  return <Panel flush><QueryView query={query} isEmpty={(data) => !data.items.length} empty={<EmptyState title="No visits yet" />}>{(data) => <><EncounterTable rows={data.items} showPatient={false} /><Pagination data={data} onPage={setPage} /></>}</QueryView></Panel>;
}

function BillingHistory({ patientId }: { patientId: string }) {
  const [page, setPage] = useState(1);
  const query = useQuery({ queryKey: [KEYS.invoices, { patientId, page }], queryFn: () => fetchInvoices({ patientId, page }) });
  return <Panel flush><QueryView query={query} isEmpty={(data) => !data.items.length} empty={<EmptyState title="No invoices yet" />}>{(data) => <><InvoiceTable rows={data.items} showPatient={false} /><Pagination data={data} onPage={setPage} /></>}</QueryView></Panel>;
}
