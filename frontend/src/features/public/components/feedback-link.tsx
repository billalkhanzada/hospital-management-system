"use client";
import { useField } from "formik";
import { Star } from "@/components/ui/icons";
import { useState } from "react";
import { AppForm } from "@/components/forms/app-form";
import { FieldMessage, TextareaField } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { useSave } from "@/hooks/use-save";
import { useText } from "@/i18n/use-text";
import { cn } from "@/utils/cn";
import { feedbackSchema } from "../schema";
import { fetchFeedback, sendFeedback } from "../service";
import type { FeedbackPage } from "../types";
import { LinkPage } from "./link-page";

export function FeedbackLinkScreen() {
  return <LinkPage kind="feedback" load={fetchFeedback} clinicOf={(data) => data.clinic}>{(data, token) => <Feedback page={data} token={token} />}</LinkPage>;
}

function Feedback({ page, token }: { page: FeedbackPage; token: string }) {
  const { say } = useText();
  const [isDone, setIsDone] = useState(page.isDone);
  const send = useSave({ save: sendFeedback, refresh: [], showError: false });
  if (isDone) {
    return (
      <div role="status">
        <h1 className="text-2xl font-bold">{say("Thank you for your feedback")}</h1>
        {/* Everyone sees the same link, whatever they rated. */}
        {page.clinic.reviewUrl && <p className="mt-3">{say("You can also write a public review:")} <a href={page.clinic.reviewUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand underline">{say("Open the review page")}</a></p>}
      </div>
    );
  }
  return (
    <>
      <h1 className="mb-5 text-2xl font-bold">{say("How was your visit?")}</h1>
      <AppForm initialValues={{ rating: "", comment: "" }} schema={feedbackSchema} onSubmit={async (values) => { await send.mutateAsync({ token, rating: Number(values.rating), comment: values.comment }); setIsDone(true); }}>
        {(form) => <><Stars /><TextareaField name="comment" label="What should we know?" rows={4} /><Button type="submit" isLoading={form.isSubmitting}>Send feedback</Button></>}
      </AppForm>
    </>
  );
}

function Stars() {
  const { say } = useText();
  const [field, meta, helpers] = useField<string>("rating");
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-semibold">{say("Rating")} <span className="text-bad" aria-hidden>*</span></legend>
      <div className="flex gap-1">
        {["1", "2", "3", "4", "5"].map((value) => (
          <label key={value} className="cursor-pointer rounded p-1 has-focus-visible:outline-2 has-focus-visible:outline-brand">
            <input type="radio" name="rating" value={value} aria-label={`${value} of 5`} checked={field.value === value} onChange={() => void helpers.setValue(value)} className="sr-only" />
            <Star className={cn("size-9", Number(field.value) >= Number(value) ? "fill-now text-now" : "text-line-strong")} aria-hidden />
          </label>
        ))}
      </div>
      <FieldMessage>{meta.touched ? meta.error : null}</FieldMessage>
    </fieldset>
  );
}
