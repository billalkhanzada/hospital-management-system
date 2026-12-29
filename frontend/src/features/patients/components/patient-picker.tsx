"use client";
import { useText } from "@/i18n/use-text";
import { useQuery } from "@tanstack/react-query";
import { useField } from "formik";
import { X } from "@/components/ui/icons";
import { useId, useState, type KeyboardEvent } from "react";
import { FieldMessage } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { controlClass } from "@/components/ui/control";
import { KEYS } from "@/constants/query-keys";
import { useDebounced } from "@/hooks/use-debounced";
import type { PatientRef } from "@/types/api";
import { cn } from "@/utils/cn";
import { formatDay, fullName } from "@/utils/format";
import { fetchPatients } from "../service";

type PatientPickerProps = { name: string; label: string; required?: boolean; initial?: PatientRef | null };

// Finds a patient by name, number or phone. Works with the keyboard.
export function PatientPicker({ name, label, required, initial }: PatientPickerProps) {
  const { say } = useText();
  const [, meta, helpers] = useField<string>(name);
  const [chosen, setChosen] = useState<PatientRef | null>(initial ?? null);
  const [text, setText] = useState("");
  const [active, setActive] = useState(0);
  const id = useId();
  const search = useDebounced(text.trim());
  const isSearching = search.length >= 2 && !chosen;
  const query = useQuery({ queryKey: [KEYS.patients, "picker", search], queryFn: ({ signal }) => fetchPatients({ search, pageSize: 8 }, signal), enabled: isSearching });
  const results = isSearching ? (query.data?.items ?? []) : [];

  const choose = (patient: PatientRef | null): void => {
    setChosen(patient);
    setText("");
    setActive(0);
    void helpers.setValue(patient?.id ?? "");
  };
  const handleKey = (event: KeyboardEvent): void => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setActive((current) => (results.length ? (current + (event.key === "ArrowDown" ? 1 : -1) + results.length) % results.length : 0));
    }
    if (event.key === "Enter" && results[active]) { event.preventDefault(); choose(results[active]); }
  };

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">{label} {required && <span className="text-bad" aria-hidden>*</span>}</label>
      {chosen ? (
        <div className="flex h-10 items-center justify-between rounded-control border border-line-strong bg-canvas ps-3 text-sm">
          <span className="truncate"><strong className="font-semibold">{fullName(chosen)}</strong> <span className="text-ink-soft">{chosen.patientNumber}</span></span>
          <Button variant="quiet" size="icon" aria-label="Choose another patient" onClick={() => choose(null)}><X className="size-4" aria-hidden /></Button>
        </div>
      ) : (
        <input
          id={id} type="text" role="combobox" autoComplete="off" value={text} placeholder="Name, patient number or phone" onChange={(event) => { setText(event.target.value); setActive(0); }} onKeyDown={handleKey} onBlur={() => void helpers.setTouched(true)}
          aria-expanded={isSearching} aria-controls={`${id}-list`} aria-activedescendant={results[active] ? `${id}-${active}` : undefined} aria-invalid={Boolean(meta.touched && meta.error)} aria-required={required} className={cn(controlClass, "h-10")}
        />
      )}
      {isSearching && (
        <ul id={`${id}-list`} role="listbox" aria-label="Matching patients" className="mt-1 max-h-60 overflow-y-auto rounded-control border border-line bg-surface shadow-md">
          {results.map((patient, index) => (
            <li key={patient.id} id={`${id}-${index}`} role="option" aria-selected={index === active} onPointerDown={(event) => event.preventDefault()} onClick={() => choose(patient)} className={cn("cursor-pointer px-3 py-2 text-sm hover:bg-canvas", index === active && "bg-canvas")}>
              <span className="font-semibold">{fullName(patient)}</span> <span className="text-ink-soft">{patient.patientNumber}{say(", born")}{" "}{formatDay(patient.dateOfBirth)}</span>
            </li>
          ))}
          {!results.length && <li role="status" className="px-3 py-2.5 text-sm text-ink-soft">{query.isFetching ? "Searching" : query.isError ? "Search failed. Try again." : "No patient found"}</li>}
        </ul>
      )}
      <FieldMessage>{meta.touched && !chosen ? meta.error : null}</FieldMessage>
    </div>
  );
}
