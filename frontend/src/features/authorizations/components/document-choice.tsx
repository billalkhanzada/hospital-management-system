"use client";
import { useQuery } from "@tanstack/react-query";
import { KEYS } from "@/constants/query-keys";
import { fetchDocuments } from "@/features/patients/service";
import { CATEGORY_LABELS } from "@/features/patients/types";
import { useText } from "@/i18n/use-text";

const MAX_FILES = 3;
const MAX_SIZE = 5 * 1024 * 1024;

type DocumentChoiceProps = { patientId: string; chosen: string[]; onChange: (ids: string[]) => void };

// Lets staff pick which patient files the AI may read for the draft.
export function DocumentChoice({ patientId, chosen, onChange }: DocumentChoiceProps) {
  const { say } = useText();
  const { data = [] } = useQuery({ queryKey: [KEYS.patients, patientId, "documents"], queryFn: () => fetchDocuments(patientId) });
  const documents = data.filter((item) => item.size <= MAX_SIZE);
  if (!documents.length) return null;
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-semibold">{say("Documents for the AI draft")}</legend>
      <p className="mb-2 text-[0.8125rem] text-ink-faint">{say("Choose up to three. They are sent to the AI service as they are, so pick only what the insurer needs.")}</p>
      <ul className="max-h-48 divide-y divide-line overflow-y-auto rounded-control border border-line">
        {documents.map((item) => {
          const isChosen = chosen.includes(item.id);
          return (
            <li key={item.id}>
              <label className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm">
                <input type="checkbox" className="size-4 accent-brand" checked={isChosen} disabled={!isChosen && chosen.length >= MAX_FILES} onChange={() => onChange(isChosen ? chosen.filter((id) => id !== item.id) : [...chosen, item.id])} />
                <span className="min-w-0 flex-1 truncate">{item.fileName}</span><span className="text-ink-soft">{say(CATEGORY_LABELS[item.category])}</span>
              </label>
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}
