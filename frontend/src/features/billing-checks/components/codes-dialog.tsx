"use client";
import { FieldArray } from "formik";
import { Plus, Trash2 } from "@/components/ui/icons";
import * as Yup from "yup";
import { FormDialog } from "@/components/forms/form-dialog";
import { SelectField, TextField } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { KEYS } from "@/constants/query-keys";
import { useActiveItems } from "@/features/catalogs/hooks";
import { useText } from "@/i18n/use-text";
import { numberIn, required } from "@/utils/validation";
import type { CodesInput, ProcedureCode } from "../service";

const code = Yup.string().trim().matches(/^[A-Za-z0-9][A-Za-z0-9.-]{1,11}$/, { message: "Use letters, numbers, dots or dashes", excludeEmptyString: true }).required("Code is required");
const schema = Yup.object({
  diagnoses: Yup.array().of(Yup.object({ code, description: required("Diagnosis", 255) })), procedures: Yup.array().of(Yup.object({ code, name: required("Procedure", 255), units: numberIn("Units", 1, 999).required("Units is required") })),
});

type CodesDialogProps = { id: string; diagnoses: { id: string; code: string | null; description: string }[]; procedures: ProcedureCode[]; save: (input: CodesInput & { id: string }) => Promise<unknown>; onClose: () => void };

// Diagnosis and procedure codes of one visit. Used by doctors and by billing staff.
export function CodesDialog({ id, diagnoses, procedures, save, onClose }: CodesDialogProps) {
  const { say } = useText();
  const diagnosisCodes = useActiveItems("diagnosis-codes");
  const procedureCodes = useActiveItems("procedure-codes");
  const initialValues = {
    diagnoses: (diagnoses.length ? diagnoses : [{ id: "", code: "", description: "" }]).map((item) => ({ id: item.id, code: item.code ?? "", description: item.description })),
    procedures: (procedures.length ? procedures : [{ code: "", name: "", units: 1 }]).map((item) => ({ code: item.code, name: item.name, units: String(item.units) })),
  };
  const submit = (values: typeof initialValues) => save({ id, diagnoses: values.diagnoses.map((item) => ({ ...item, id: item.id || undefined })), procedures: values.procedures.map((item) => ({ ...item, units: Number(item.units) })) });
  return (
    <FormDialog title="Billing codes" width="lg" initialValues={initialValues} schema={schema} save={submit} refresh={[KEYS.billingChecks, KEYS.encounters, KEYS.tasks]} success="Codes saved" submitLabel="Save codes" onClose={onClose}>
      {({ values, setFieldValue }) => (
        <>
          <datalist id="diagnosis-codes">{diagnosisCodes.map((item) => <option key={item.id} value={item.code}>{item.name}</option>)}</datalist>
          <fieldset>
            <legend className="mb-2 font-bold">{say("Diagnosis codes")}</legend>
            <FieldArray name="diagnoses">
              {(list) => (
                <div className="space-y-3">
                  {values.diagnoses.map((item, index) => (
                    <div key={item.id || index} className="grid items-start gap-3 sm:grid-cols-[9rem_1fr_auto]">
                      <TextField name={`diagnoses.${index}.code`} label="Code" required list="diagnosis-codes" onPick={(value) => { const known = diagnosisCodes.find((row) => row.code === value.toUpperCase()); if (known && !item.description) void setFieldValue(`diagnoses.${index}.description`, known.name); }} />
                      <TextField name={`diagnoses.${index}.description`} label="Diagnosis" required disabled={Boolean(item.id)} />
                      {!item.id && <Button variant="quiet" size="icon" className="sm:mt-6.5" aria-label="Remove diagnosis" onClick={() => list.remove(index)}><Trash2 className="size-4" aria-hidden /></Button>}
                    </div>
                  ))}
                  <Button variant="secondary" size="sm" onClick={() => list.push({ id: "", code: "", description: "" })}><Plus className="size-4" aria-hidden /> Add diagnosis</Button>
                </div>
              )}
            </FieldArray>
          </fieldset>
          <fieldset className="border-t border-line pt-4">
            <legend className="mb-2 font-bold">{say("Procedure codes")}</legend>
            <FieldArray name="procedures">
              {(list) => (
                <div className="space-y-3">
                  {values.procedures.map((_, index) => (
                    <div key={index} className="grid items-start gap-3 sm:grid-cols-[9rem_1fr_5rem_auto]">
                      <TextField name={`procedures.${index}.code`} label="Procedure code" required /><TextField name={`procedures.${index}.name`} label="Procedure" required /><TextField name={`procedures.${index}.units`} label="Units" required inputMode="numeric" />
                      <Button variant="quiet" size="icon" className="sm:mt-6.5" aria-label="Remove procedure" onClick={() => list.remove(index)}><Trash2 className="size-4" aria-hidden /></Button>
                    </div>
                  ))}
                  {procedureCodes.length > 0 && <ProcedurePicker options={procedureCodes} onPick={(row) => { const empty = values.procedures.findIndex((item) => !item.code && !item.name); const next = { code: row.code, name: row.name, units: "1" }; if (empty >= 0) list.replace(empty, next); else list.push(next); }} />}
                  <Button variant="secondary" size="sm" onClick={() => list.push({ code: "", name: "", units: "1" })}><Plus className="size-4" aria-hidden /> Add procedure</Button>
                </div>
              )}
            </FieldArray>
          </fieldset>
        </>
      )}
    </FormDialog>
  );
}

function ProcedurePicker({ options, onPick }: { options: { id: string; code: string; name: string }[]; onPick: (row: { code: string; name: string }) => void }) {
  return <SelectField name="picked" label="Add from the clinic's list" placeholder="Choose a procedure" options={options.map((row) => ({ value: row.id, label: `${row.code}, ${row.name}` }))} onPick={(id) => { const row = options.find((item) => item.id === id); if (row) onPick(row); }} />;
}
