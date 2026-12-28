"use client";
import * as Yup from "yup";
import { AppForm } from "@/components/forms/app-form";
import { TextField } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { answersSchema, emptyAnswers } from "@/features/specialty-forms/answers";
import { AnswerField } from "@/features/specialty-forms/components/answer-field";
import type { FormAnswers, PublicForm } from "../types";
import { SignaturePad } from "./signature-pad";

type PatientFormFillProps = { form: Pick<PublicForm, "kind" | "name" | "body" | "fields">; onSend: (input: FormAnswers) => Promise<unknown> };

// Questions before a visit, or a consent text with a signature.
export function PatientFormFill({ form, onSend }: PatientFormFillProps) {
  const isConsent = form.kind === "CONSENT";
  const fields = form.fields.map((field) => ({ ...field, key: `answers.${field.key}` }));
  const schema = Yup.object({ answers: answersSchema(form.fields), signerName: isConsent ? Yup.string().trim().max(160).required("Full name is required") : Yup.string(), signature: isConsent ? Yup.string().required("Sign in the box") : Yup.string() });
  return (
    <AppForm initialValues={{ answers: emptyAnswers(form.fields), signerName: "", signature: "" }} schema={schema} onSubmit={onSend} className="space-y-5">
      {(state) => (
        <>
          {form.body && <p className="max-w-prose whitespace-pre-line">{form.body}</p>}
          {fields.map((field) => <AnswerField key={field.key} field={field} />)}
          {isConsent && <><TextField name="signerName" label="Full name of the person signing" required autoComplete="name" /><SignaturePad name="signature" /></>}
          <Button type="submit" isLoading={state.isSubmitting} className="w-full sm:w-auto">{isConsent ? "Sign and send" : "Send form"}</Button>
        </>
      )}
    </AppForm>
  );
}
