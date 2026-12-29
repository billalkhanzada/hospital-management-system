"use client";
import { useText } from "@/i18n/use-text";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { AppForm } from "@/components/forms/app-form";
import { FormActions } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Facts, Panel } from "@/components/ui/panel";
import { KEYS } from "@/constants/query-keys";
import { useAddEntry } from "@/features/clinical-records/hooks";
import type { Encounter } from "@/features/encounters/types";
import { formatDateTime } from "@/utils/format";
import { answersSchema, emptyAnswers, showAnswer, visibleFields } from "../answers";
import { fetchForms, type SpecialtyForm } from "../service";
import { AnswerField } from "./answer-field";

// Shows completed specialty forms and offers the ones that fit this visit.
export function VisitForms({ encounter, canEdit }: { encounter: Encounter; canEdit: boolean }) {
  const { say } = useText();
  const [filling, setFilling] = useState<SpecialtyForm | null>(null);
  const { data: forms } = useQuery({ queryKey: [KEYS.forms], queryFn: fetchForms, enabled: canEdit });
  const available = canEdit ? (forms?.filter((form) => form.isActive && form.specialty === encounter.specialty) ?? []) : [];
  return (
    <Panel title="Specialty forms" actions={available.length > 0 && <span className="flex flex-wrap gap-2">{available.map((form) => <Button key={form.id} size="sm" variant="secondary" onClick={() => setFilling(form)}>Fill in {form.name.toLowerCase()}</Button>)}</span>}>
      {encounter.submissions.length ? (
        <ul className="space-y-6 divide-y divide-line">
          {encounter.submissions.map((submission) => (
            <li key={submission.id} className="not-first:pt-6">
              <p className="font-bold">{submission.form.name}</p><p className="mb-3 text-sm text-ink-faint">{formatDateTime(submission.createdAt, encounter.location.timezone)}</p>
              <Facts items={visibleFields(submission.form.fields, submission.answers).map((field) => [field.label, showAnswer(field, submission.answers[field.key])])} />
            </li>
          ))}
        </ul>
      ) : <p className="text-ink-soft">{say("No forms completed for this visit.")}</p>}
      {filling && <FillDialog form={filling} encounterId={encounter.id} onClose={() => setFilling(null)} />}
    </Panel>
  );
}

function FillDialog({ form, encounterId, onClose }: { form: SpecialtyForm; encounterId: string; onClose: () => void }) {
  const add = useAddEntry("Form saved");
  return (
    <Modal title={form.name} onClose={onClose} width="lg">
      <AppForm initialValues={emptyAnswers(form.fields)} schema={answersSchema(form.fields)} onSubmit={async (answers) => { await add.mutateAsync({ id: encounterId, kind: "form-submissions", body: { formId: form.id, answers } }); onClose(); }}>
        {(state) => (
          <>
            {visibleFields(form.fields, state.values).map((field) => <AnswerField key={field.key} field={field} />)}
            <FormActions><Button variant="secondary" onClick={onClose}>Go back</Button><Button type="submit" isLoading={state.isSubmitting}>Save form</Button></FormActions>
          </>
        )}
      </AppForm>
    </Modal>
  );
}
