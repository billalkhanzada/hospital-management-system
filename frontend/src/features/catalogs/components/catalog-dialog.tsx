"use client";
import { FieldArray } from "formik";
import { Plus } from "@/components/ui/icons";
import * as Yup from "yup";
import { CheckboxField, SelectField, TextareaField, TextField } from "@/components/forms/fields";
import { FormDialog } from "@/components/forms/form-dialog";
import { Button } from "@/components/ui/button";
import { KEYS } from "@/constants/query-keys";
import { emptyMedicine, medicineItemsSchema, toItemValues, type MedicineValues } from "@/features/prescriptions/items";
import { MedicineFields } from "@/features/prescriptions/components/medicine-fields";
import { QuestionList } from "@/features/specialty-forms/components/question-list";
import { newQuestion, toFields, toQuestions, type Question } from "@/features/specialty-forms/questions";
import { useText } from "@/i18n/use-text";
import { cn } from "@/utils/cn";
import { CATALOGS, type CatalogRow } from "../catalogs";
import { saveCatalogItem, type CatalogKind, type FormTemplate, type PrescriptionTemplate } from "../service";

type Values = { [name: string]: string | boolean | Question[] | MedicineValues[]; fields: Question[]; items: MedicineValues[] };

// Reads the saved item into text fields.
const toValues = (kind: CatalogKind, item?: CatalogRow): Values => {
  const saved = (item ?? {}) as Record<string, unknown>;
  const plain = Object.fromEntries([...CATALOGS[kind].fields, { name: "notes" }].map(({ name }) => [name, typeof saved[name] === "boolean" ? saved[name] : saved[name] === undefined || saved[name] === null ? "" : String(saved[name])]));
  return {
    ...plain, isActive: saved.isActive !== false,
    fields: kind === "form-templates" ? (item ? toQuestions((item as FormTemplate).fields) : [newQuestion()]) : [],
    items: kind === "prescription-templates" ? (item ? toItemValues((item as PrescriptionTemplate).items) : [emptyMedicine()]) : [],
  };
};

export function CatalogDialog({ kind, item, onClose }: { kind: CatalogKind; item?: CatalogRow; onClose: () => void }) {
  const { say } = useText();
  const { single, fields, schema } = CATALOGS[kind];
  const isTemplate = kind === "prescription-templates";
  const isForm = kind === "form-templates";
  const save = ({ fields: questions, items, isActive, ...values }: Values) =>
    saveCatalogItem({ kind, id: item?.id, ...values, ...(item && !("isActive" in item) ? {} : { isActive }), ...(isForm && { fields: toFields(questions) }), ...(isTemplate && { items }) });
  return (
    <FormDialog title={`${item ? "Edit" : "New"} ${single}`} width={isTemplate || isForm ? "lg" : "md"} initialValues={toValues(kind, item)} schema={isTemplate ? schema.concat(Yup.object({ items: medicineItemsSchema })) : schema} save={save} refresh={[KEYS.catalogs, KEYS.stock]} success="Saved" submitLabel="Save" onClose={onClose}>
      {(form) => (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            {fields.map(({ type = "text", isWide, options = [], ...field }) => {
              const props = { ...field, className: cn(isWide && "sm:col-span-2") };
              if (type === "check") return <CheckboxField key={field.name} {...props} />;
              if (type === "choice") return <SelectField key={field.name} {...props} options={options} placeholder={options[0]?.value === "" ? undefined : "Choose"} />;
              return type === "long" ? <TextareaField key={field.name} {...props} rows={5} /> : <TextField key={field.name} {...props} inputMode={type === "number" ? "decimal" : undefined} />;
            })}
          </div>
          {isForm && item && <p className="rounded-control bg-brand-tint px-4 py-2.5 text-sm">{say("Changes make a new version. Forms already sent keep their questions.")}</p>}
          {isForm && <QuestionList questions={form.values.fields} minimum={form.values.kind === "CONSENT" ? 0 : 1} isForPatients />}
          {isTemplate && (
            <FieldArray name="items">
              {(list) => (
                <>
                  {form.values.items.map((medicine, index) => <MedicineFields key={medicine.key} index={index} canRemove={form.values.items.length > 1} onRemove={() => list.remove(index)} />)}
                  <Button variant="secondary" size="sm" onClick={() => list.push(emptyMedicine())}><Plus className="size-4" aria-hidden /> Add another medicine</Button>
                </>
              )}
            </FieldArray>
          )}
          {isTemplate && <TextareaField name="notes" label="Notes" rows={2} />}
          {!CATALOGS[kind].canDelete && <CheckboxField name="isActive" label="Can be chosen" hint={say("Turn off to hide it without losing old records")} />}
        </>
      )}
    </FormDialog>
  );
}
