"use client";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { AppForm } from "@/components/forms/app-form";
import { FormActions, TextareaField, TextField } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Facts, Panel } from "@/components/ui/panel";
import { QueryView } from "@/components/ui/states";
import { KEYS } from "@/constants/query-keys";
import { fetchRevisions, updateEncounter } from "@/features/encounters/service";
import type { Encounter } from "@/features/encounters/types";
import { useSave } from "@/hooks/use-save";
import { useUnsavedGuard } from "@/hooks/use-unsaved-guard";
import { formatDateTime, formatDay } from "@/utils/format";
import { useAddEntry } from "../hooks";
import { addendumSchema, notesSchema } from "../schema";

type PanelProps = { encounter: Encounter; canEdit: boolean };

const facts = (note: { chiefComplaint: string; symptoms: string | null; notes: string | null; followUpOn: string | null }): [string, string | null][] => [["Main complaint", note.chiefComplaint], ["Symptoms", note.symptoms], ["Consultation notes", note.notes], ["Follow-up", formatDay(note.followUpOn)]];

// Tells the page when notes have unsaved text and guards against losing them.
function UnsavedText({ isDirty, onChange }: { isDirty: boolean; onChange: (isDirty: boolean) => void }) {
  useUnsavedGuard(isDirty);
  useEffect(() => onChange(isDirty), [isDirty, onChange]);
  return <span className="grow self-center text-sm text-ink-soft" role="status">{isDirty ? "You have unsaved changes" : ""}</span>;
}

export function NotesPanel({ encounter, canEdit, onDirtyChange }: PanelProps & { onDirtyChange: (isDirty: boolean) => void }) {
  // The version this person started from, so a newer save by someone else is noticed.
  const [version] = useState(encounter.version);
  const [showsHistory, setShowsHistory] = useState(false);
  const save = useSave({ save: updateEncounter, refresh: [KEYS.encounters], success: "Notes saved", showError: false });
  const historyButton = encounter._count.revisions > 0 && <Button size="sm" variant="quiet" onClick={() => setShowsHistory(true)}>Earlier versions ({encounter._count.revisions})</Button>;
  const initialValues = { chiefComplaint: encounter.chiefComplaint, symptoms: encounter.symptoms ?? "", notes: encounter.notes ?? "", followUpOn: encounter.followUpOn?.slice(0, 10) ?? "" };
  return (
    <Panel title="Consultation notes" actions={historyButton}>
      {canEdit ? (
        <AppForm initialValues={initialValues} schema={notesSchema} onSubmit={async (values, helpers) => { await save.mutateAsync({ id: encounter.id, version, ...values }); helpers.resetForm({ values }); }}>
          {(form) => (
            <>
              <TextField name="chiefComplaint" label="Main complaint" required /><TextareaField name="symptoms" label="Symptoms" /><TextareaField name="notes" label="Notes" rows={8} />
              <TextField name="followUpOn" label="Follow-up date" type="date" hint="A follow-up task is created when the visit is signed" className="sm:w-64" />
              <FormActions><UnsavedText isDirty={form.dirty} onChange={onDirtyChange} />{form.dirty && <Button variant="secondary" disabled={form.isSubmitting} onClick={() => form.resetForm()}>Discard changes</Button>}<Button type="submit" disabled={!form.dirty} isLoading={form.isSubmitting}>Save notes</Button></FormActions>
            </>
          )}
        </AppForm>
      ) : <Facts className="sm:grid-cols-1" items={facts(encounter)} />}
      {showsHistory && <RevisionsDialog encounter={encounter} onClose={() => setShowsHistory(false)} />}
    </Panel>
  );
}

function RevisionsDialog({ encounter, onClose }: { encounter: Encounter; onClose: () => void }) {
  const query = useQuery({ queryKey: [KEYS.encounters, encounter.id, "revisions"], queryFn: () => fetchRevisions(encounter.id) });
  return (
    <Modal title="Earlier versions" onClose={onClose}>
      <QueryView query={query}>
        {(data) => <ol className="space-y-6 divide-y divide-line">{data.map((revision) => <li key={revision.id} className="pb-1 not-first:pt-6"><p className="mb-3 font-bold">Version {revision.version}, replaced {formatDateTime(revision.createdAt, encounter.location.timezone)}</p><Facts className="sm:grid-cols-1" items={facts(revision.snapshot)} /></li>)}</ol>}
      </QueryView>
    </Modal>
  );
}

export function AddendaPanel({ encounter, canAdd }: { encounter: Encounter; canAdd: boolean }) {
  const add = useAddEntry("Addendum added");
  return (
    <Panel title="Addenda">
      {encounter.addenda.length ? (
        <ul className="space-y-4">{encounter.addenda.map((item) => <li key={item.id}><p className="whitespace-pre-line">{item.text}</p><p className="mt-0.5 text-sm text-ink-faint">{item.authorName}, {formatDateTime(item.createdAt, encounter.location.timezone)}</p></li>)}</ul>
      ) : <p className="text-ink-soft">Nothing was added after signing.</p>}
      {canAdd && (
        <AppForm className="mt-5 border-t border-line pt-5" initialValues={{ text: "" }} schema={addendumSchema} onSubmit={async (body, helpers) => { await add.mutateAsync({ id: encounter.id, kind: "addenda", body }); helpers.resetForm(); }}>
          {(form) => <><TextareaField name="text" label="New addendum" required rows={2} /><FormActions><Button type="submit" variant="secondary" isLoading={form.isSubmitting}>Add addendum</Button></FormActions></>}
        </AppForm>
      )}
    </Panel>
  );
}
