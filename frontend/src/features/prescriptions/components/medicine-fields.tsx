"use client";
import { useFormikContext } from "formik";
import { X } from "@/components/ui/icons";
import { useId } from "react";
import { TextField } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { usePermissions } from "@/features/auth/hooks";
import { useActiveItems } from "@/features/catalogs/hooks";
import { useText } from "@/i18n/use-text";
import { URDU_INSTRUCTIONS } from "../items";

type MedicineFieldsProps = { index: number; canRemove: boolean; onRemove: () => void };

// One medicine. Typing a name from the clinic's list fills in its usual dose.
export function MedicineFields({ index, canRemove, onRemove }: MedicineFieldsProps) {
  const { say } = useText();
  const { can } = usePermissions();
  const form = useFormikContext();
  const medicines = useActiveItems("medicines", can("prescriptions.view"));
  const id = useId();
  const name = `items.${index}`;
  const pick = (text: string): void => {
    const medicine = medicines.find((item) => item.name.toLowerCase() === text.trim().toLowerCase());
    void form.setFieldValue(`${name}.medicineId`, medicine?.id ?? "");
    if (medicine?.strength) void form.setFieldValue(`${name}.dosage`, medicine.strength);
    if (medicine?.frequency) void form.setFieldValue(`${name}.frequency`, medicine.frequency);
  };
  return (
    <fieldset className="rounded-control border border-line p-4">
      <legend className="px-1.5 text-sm font-bold">{say("Medicine")} {index + 1}</legend>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField name={`${name}.medicine`} label="Medicine" required list={`${id}-medicines`} autoComplete="off" onPick={pick} /><TextField name={`${name}.dosage`} label="Dosage" required placeholder="500 mg" />
        <TextField name={`${name}.frequency`} label="Frequency" required placeholder="Twice a day" /><TextField name={`${name}.durationDays`} label="Days" inputMode="numeric" required />
        <TextField name={`${name}.instructions`} label="Instructions" placeholder="After food" className="sm:col-span-2" />
      </div>
      <datalist id={`${id}-medicines`}>{medicines.map((item) => <option key={item.id} value={item.name} />)}</datalist>
      <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label={say("Urdu instructions")}>
        {URDU_INSTRUCTIONS.map((text) => <button key={text} type="button" lang="ur" dir="rtl" onClick={() => void form.setFieldValue(`${name}.instructions`, text)} className="rounded-control border border-line-strong/60 px-2.5 py-1 text-sm hover:bg-canvas">{text}</button>)}
      </div>
      {canRemove && <Button variant="quiet" size="sm" className="mt-3" onClick={onRemove}><X className="size-4" aria-hidden /> {say("Remove medicine")} {index + 1}</Button>}
    </fieldset>
  );
}
