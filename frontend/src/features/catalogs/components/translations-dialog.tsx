"use client";
import { useState } from "react";
import * as Yup from "yup";
import { AppForm } from "@/components/forms/app-form";
import { CheckboxField, FormActions, TextareaField, TextField } from "@/components/forms/fields";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { toOptions } from "@/constants/labels";
import { KEYS } from "@/constants/query-keys";
import { useSave } from "@/hooks/use-save";
import { FIXED_TEXTS, LANGUAGE_NAMES, type FormLanguage, type FormTranslation } from "@/i18n/form-language";
import { URDU } from "@/i18n/urdu";
import { useText } from "@/i18n/use-text";
import { saveTranslations, type FormTemplate } from "../service";

// Every text of the form a patient reads. Plain numbers need no translation.
const textsOf = ({ name, body, fields }: FormTemplate): string[] =>
  [...new Set([name, body ?? "", ...fields.flatMap((field) => [field.label, ...field.options])].map((text) => text.trim()).filter((text) => /\p{L}/u.test(text)))];

const suggest = (language: FormLanguage, text: string): string => (language === "es" ? FIXED_TEXTS[text] : language === "ur" ? URDU[text] : undefined) ?? "";

type Values = { isReviewed: boolean; rows: { original: string; text: string }[] };
const schema = Yup.object({
  rows: Yup.array().of(Yup.object({ text: Yup.string().max(20_000, "Text is too long") }))
    .when("isReviewed", { is: true, then: (rows) => rows.of(Yup.object({ text: Yup.string().trim().required("Translate this before marking it as reviewed") })) }),
});

// Staff write or paste a translation and mark it once a person has checked it.
export function TranslationsDialog({ template, onClose }: { template: FormTemplate; onClose: () => void }) {
  const { say } = useText();
  const [saved, setSaved] = useState<FormTranslation[]>(template.translations ?? []);
  const [language, setLanguage] = useState<FormLanguage>(saved[0]?.language ?? "es");
  const save = useSave({ save: saveTranslations, refresh: [KEYS.catalogs], success: "Translation saved" });
  const formTexts = textsOf(template);
  const texts = [...formTexts, ...Object.keys(FIXED_TEXTS)];
  const current = saved.find((item) => item.language === language);
  const store = async (translations: FormTranslation[]): Promise<void> => { await save.mutateAsync({ id: template.id, translations }); setSaved(translations); };
  const others = saved.filter((item) => item.language !== language);
  const initialValues: Values = { isReviewed: current?.isReviewed ?? false, rows: texts.map((original) => ({ original, text: current?.texts[original] ?? suggest(language, original) })) };
  const submit = ({ isReviewed, rows }: Values) => store([...others, { language, isReviewed, texts: Object.fromEntries(rows.filter((row) => row.text.trim()).map((row) => [row.original, row.text.trim()])) }]);
  return (
    <Modal title={`${say("Languages")}: ${template.name}`} onClose={onClose} width="lg">
      <p className="text-ink-soft">{say("Patients can choose a language after you mark it as reviewed. Answers reach the record in the original words.")}</p>
      <div className="my-4 flex flex-wrap items-end gap-3">
        <label className="block text-sm font-semibold sm:w-60">{say("Language")}<Select value={language} onChange={(event) => setLanguage(event.target.value as FormLanguage)} options={toOptions(LANGUAGE_NAMES)} className="mt-1.5 font-normal" /></label>
        <Badge tone={current?.isReviewed ? "good" : "neutral"}>{current ? (current.isReviewed ? "Reviewed" : "Not reviewed") : "Not added"}</Badge>
        {current && <Button variant="quiet" isLoading={save.isPending} onClick={() => void store(others).catch(() => undefined)}>Remove this language</Button>}
      </div>
      <AppForm key={`${language}-${Boolean(current)}`} initialValues={initialValues} schema={schema} onSubmit={submit} className="space-y-4">
        {(form) => (
          <>
            {form.values.rows.map((row, index) => {
              const props = { name: `rows.${index}.text`, label: row.original };
              return (
                <div key={row.original}>
                  {index === formTexts.length && <h3 className="mb-3 border-t border-line pt-4 font-bold">{say("Buttons and messages")}</h3>}
                  {row.original.length > 90 ? <TextareaField {...props} rows={4} /> : <TextField {...props} />}
                </div>
              );
            })}
            <CheckboxField name="isReviewed" label="A person who speaks this language has reviewed it" hint="Only reviewed languages are offered to patients" />
            <FormActions><Button variant="secondary" onClick={onClose}>Close</Button><Button type="submit" isLoading={form.isSubmitting}>Save translation</Button></FormActions>
          </>
        )}
      </AppForm>
    </Modal>
  );
}
