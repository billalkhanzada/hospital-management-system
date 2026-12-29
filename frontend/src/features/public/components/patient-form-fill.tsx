"use client";
import { useEffect, useRef, useState } from "react";
import * as Yup from "yup";
import { AppForm } from "@/components/forms/app-form";
import { TextField } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { answersSchema, emptyAnswers, visibleFields } from "@/features/specialty-forms/answers";
import { AnswerField } from "@/features/specialty-forms/components/answer-field";
import type { SaveFile } from "@/features/specialty-forms/components/file-answer";
import { useDebounced } from "@/hooks/use-debounced";
import { FORM_LANGUAGES, FormTexts, isRightToLeft } from "@/i18n/form-language";
import { useText } from "@/i18n/use-text";
import type { FormAnswers, PublicForm } from "../types";
import { SignaturePad } from "./signature-pad";

type Answers = Record<string, unknown>;
type SaveAnswers = (answers: Answers) => Promise<unknown>;
type PatientFormFillProps = { form: Pick<PublicForm, "kind" | "name" | "body" | "fields" | "answers" | "correctionNote" | "documents" | "translations" | "patient">; hasTitle?: boolean; onSend: (input: FormAnswers) => Promise<unknown>; onSave: SaveAnswers; onFile: SaveFile };

// Lets the patient choose a reviewed language. Answers are always kept in the original words.
export function PatientFormFill(props: PatientFormFillProps) {
  const { form } = props;
  const { say } = useText();
  const [language, setLanguage] = useState(form.patient.language === "UR" && form.translations.some((item) => item.language === "ur") ? "ur" : "");
  const chosen = form.translations.find((item) => item.language === language);
  return (
    <>
      {form.translations.length > 0 && (
        <label className="mb-5 block text-sm font-semibold sm:w-60">{say("Language of this form")}
          <Select value={language} onChange={(event) => setLanguage(event.target.value)} placeholder="Original" options={form.translations.map((item) => ({ value: item.language, label: FORM_LANGUAGES[item.language] }))} className="mt-1.5 font-normal" />
        </label>
      )}
      <FormTexts value={chosen?.texts ?? null}>
        <div lang={chosen?.language} dir={chosen ? (isRightToLeft(chosen.language) ? "rtl" : "ltr") : undefined}><Questions {...props} /></div>
      </FormTexts>
    </>
  );
}

// Questions before a visit, or a consent text with a signature.
function Questions({ form, hasTitle, onSend, onSave, onFile }: PatientFormFillProps) {
  const { say } = useText();
  const isConsent = form.kind === "CONSENT";
  const [isSending, setIsSending] = useState(false);
  const fileNames = Object.fromEntries(form.documents.map((item) => [item.id, item.fileName]));
  const isPrefilled = Object.keys(form.answers ?? {}).length > 0;
  const schema = Yup.object({ answers: answersSchema(form.fields), signerName: isConsent ? Yup.string().trim().max(160).required("Full name is required") : Yup.string(), signature: isConsent ? Yup.string().required("Sign in the box") : Yup.string() });
  const send = async (values: { answers: Answers; signerName: string; signature: string }): Promise<void> => {
    setIsSending(true);
    try { await onSend(values); } catch (error) { setIsSending(false); throw error; }
  };
  return (
    <AppForm initialValues={{ answers: { ...emptyAnswers(form.fields), ...form.answers } as Answers, signerName: "", signature: "" }} schema={schema} onSubmit={send} className="space-y-5">
      {(state) => (
        <>
          {hasTitle && <h1 className="text-2xl font-bold">{say(form.name)}</h1>}
          {form.correctionNote && <p role="status" className="rounded-control bg-warn-tint px-3.5 py-2.5 text-warn"><strong>{say("The clinic asks you to correct:")}</strong> {form.correctionNote}</p>}
          {form.body && <p className="max-w-prose whitespace-pre-line">{say(form.body)}</p>}
          {isPrefilled && !form.correctionNote && <p className="text-ink-soft">{say("Some answers are filled in from before. Please check them and change what is different.")}</p>}
          {visibleFields(form.fields, state.values.answers).map((field) => <AnswerField key={field.key} field={{ ...field, key: `answers.${field.key}` }} onFile={onFile} fileNames={fileNames} />)}
          {isConsent && <><TextField name="signerName" label="Full name of the person signing" required autoComplete="name" /><SignaturePad name="signature" /></>}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2"><Button type="submit" isLoading={state.isSubmitting} className="w-full sm:w-auto">{isConsent ? "Sign and send" : "Send form"}</Button>{form.fields.length > 0 && <SavedNote answers={state.values.answers} isPaused={isSending} onSave={onSave} />}</div>
        </>
      )}
    </AppForm>
  );
}

// Saves unfinished answers a moment after typing stops, so the patient can come back later.
function SavedNote({ answers, isPaused, onSave }: { answers: Answers; isPaused: boolean; onSave: SaveAnswers }) {
  const { say } = useText();
  const settled = useDebounced(answers, 1500);
  const saved = useRef(answers);
  const save = useRef(onSave);
  const [note, setNote] = useState("");
  useEffect(() => { save.current = onSave; });
  useEffect(() => {
    if (isPaused || settled === saved.current) return;
    saved.current = settled;
    save.current(settled).then(() => setNote("Saved. You can close this page and finish later."), () => setNote("Not saved yet. Check your connection."));
  }, [settled, isPaused]);
  return <p role="status" className="text-sm text-ink-soft">{say(note)}</p>;
}
