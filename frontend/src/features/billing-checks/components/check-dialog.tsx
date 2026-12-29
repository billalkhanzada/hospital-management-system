"use client";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Modal } from "@/components/ui/modal";
import { Facts } from "@/components/ui/panel";
import { Select } from "@/components/ui/select";
import { QueryView } from "@/components/ui/states";
import { toOptions } from "@/constants/labels";
import { KEYS } from "@/constants/query-keys";
import { usePermissions } from "@/features/auth/hooks";
import { useSave } from "@/hooks/use-save";
import { useText } from "@/i18n/use-text";
import { formatDateTime, formatDay, fullName } from "@/utils/format";
import { CHECK_LABELS, CHECK_TONES, fetchCheck, holdVisit, PAYER_LABELS, releaseVisit, saveBillingCodes, sendFixes, setPayer, type CheckDetail } from "../service";
import { CodesDialog } from "./codes-dialog";

const REFRESH = [KEYS.billingChecks, KEYS.tasks];

// One visit with every reason why it cannot be billed yet.
export function CheckDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const [step, setStep] = useState<"view" | "codes" | "hold">("view");
  const query = useQuery({ queryKey: [KEYS.billingChecks, "detail", id], queryFn: () => fetchCheck(id), placeholderData: undefined });
  const hold = useSave({ save: holdVisit, refresh: REFRESH, success: "Visit put on hold" });
  const back = (): void => setStep("view");
  if (step === "codes" && query.data) return <CodesDialog id={id} diagnoses={query.data.diagnoses} procedures={query.data.procedures} save={saveBillingCodes} onClose={back} />;
  if (step === "hold") return <ConfirmDialog title="Put this visit on hold?" confirmLabel="Put on hold" reasonLabel="Reason" isLoading={hold.isPending} onClose={back} onConfirm={(reason) => hold.mutate({ id, reason }, { onSuccess: back })}>It cannot be exported until someone releases it.</ConfirmDialog>;
  return <Modal title="Billing check" onClose={onClose} width="lg"><QueryView query={query}>{(check) => <Details check={check} onCodes={() => setStep("codes")} onHold={() => setStep("hold")} />}</QueryView></Modal>;
}

function Details({ check, onCodes, onHold }: { check: CheckDetail; onCodes: () => void; onHold: () => void }) {
  const { say } = useText();
  const { can, isOn } = usePermissions();
  const { visit, encounterId: id } = check;
  const release = useSave({ save: releaseVisit, refresh: REFRESH, success: "Visit released" });
  const send = useSave({ save: sendFixes, refresh: REFRESH, success: "Problems sent as tasks" });
  const pay = useSave({ save: setPayer, refresh: REFRESH, success: "Payer saved" });
  const canManage = can("coding.manage");
  const unsent = check.issues.some((issue) => !check.tasks.some((task) => task.issueKey === issue.key));
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><p className="text-xl font-bold">{fullName(visit.patient)} <span className="text-base font-normal text-ink-soft">{visit.patient.patientNumber}</span></p><Badge tone={CHECK_TONES[check.status]}>{CHECK_LABELS[check.status]}</Badge></div>
      {check.changedAfterExport && <p role="alert" className="mb-4 rounded-control bg-warn-tint px-3.5 py-2.5 text-sm text-warn">{say("This visit changed after it was exported. Check it and export it again if the bill must change.")}</p>}
      {check.holdReason && <p className="mb-4 rounded-control bg-warn-tint px-3.5 py-2.5 text-sm text-warn">{say("On hold:")} {check.holdReason}</p>}
      {check.issues.length > 0 && (
        <section className="mb-5"><h3 className="mb-2 font-bold">{say("What is missing")}</h3>
          <ul className="space-y-2">{check.issues.map((issue) => { const task = check.tasks.find((item) => item.issueKey === issue.key); return <li key={issue.key} className="rounded-control bg-bad-tint px-3.5 py-2.5 text-sm"><span className="text-bad">{say(issue.text)}</span>{task && <span className="block text-ink-soft">{say("Task sent to")} {task.assignedTo ? fullName(task.assignedTo) : task.role?.name}</span>}</li>; })}</ul>
        </section>
      )}
      <Facts items={[
        ["Visit", formatDateTime(visit.startedAt, visit.location.timezone)], ["Doctor", `Dr. ${fullName(visit.doctor)}`], ["License number", visit.doctor.licenseNumber], ["Location", visit.location.name], ["Insurance", check.policies.map((policy) => `${policy.insurer.name}, ${policy.policyNumber}${policy.expiresOn ? `, ${formatDay(policy.expiresOn)}` : ""}`).join("\n")], ["Authorization number", check.authorization?.number],
        ["Diagnosis codes", check.diagnoses.map((item) => `${item.code ?? "?"} ${item.description}`).join("\n")], ["Procedure codes", check.procedures.map((item) => `${item.code} ${item.name}, ${item.units}`).join("\n")],
      ]} />
      {canManage && (
        <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-line pt-5">
          <Button onClick={onCodes}>Edit codes</Button>
          {isOn("tasks") && unsent && <Button variant="secondary" isLoading={send.isPending} onClick={() => send.mutate(id)}>Send problems as tasks</Button>}
          {check.holdReason ? <Button variant="secondary" isLoading={release.isPending} onClick={() => release.mutate(id)}>Release</Button> : <Button variant="secondary" onClick={onHold}>Put on hold</Button>}
          <Select aria-label="Who pays" value={check.payer} disabled={pay.isPending} onChange={(event) => pay.mutate({ id, payer: event.target.value })} options={toOptions(PAYER_LABELS)} className="w-36" />
          {can("encounters.view") && <ButtonLink variant="quiet" href={`/encounters/${id}`}>Open visit</ButtonLink>}
        </div>
      )}
    </>
  );
}
