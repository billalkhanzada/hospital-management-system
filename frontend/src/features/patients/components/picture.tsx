"use client";
import { useEffect, useState } from "react";
import { Skeleton } from "@/components/ui/states";
import { useText } from "@/i18n/use-text";
import { formatDay } from "@/utils/format";
import { fetchPicture } from "../service";
import { CATEGORY_LABELS, type PatientDocument } from "../types";

export const dayOf = (document: PatientDocument): string => document.takenOn ?? document.createdAt;

// Shows one private picture and frees its memory when it closes.
export function Picture({ patientId, document }: { patientId: string; document: PatientDocument }) {
  const { say } = useText();
  const [url, setUrl] = useState<string | null>(null);
  const [hasFailed, setHasFailed] = useState(false);
  useEffect(() => {
    let current: string | null = null;
    let isOpen = true;
    fetchPicture(patientId, document.id).then((blob) => { if (!isOpen) return; current = URL.createObjectURL(blob); setUrl(current); }).catch(() => { if (isOpen) setHasFailed(true); });
    return () => { isOpen = false; if (current) URL.revokeObjectURL(current); };
  }, [patientId, document.id]);
  return (
    <figure>
      {hasFailed ? <p role="alert" className="text-bad">{say("The picture could not be loaded.")}</p> : url
        // eslint-disable-next-line @next/next/no-img-element -- a private picture held in memory
        ? <img src={url} alt={[CATEGORY_LABELS[document.category], document.bodyArea].filter(Boolean).join(", ")} className="max-h-[65dvh] w-full rounded-control bg-ink object-contain" /> : <Skeleton className="h-72" />}
      <figcaption className="mt-2 text-sm"><strong>{formatDay(dayOf(document))}</strong>{document.bodyArea && `, ${document.bodyArea}`}</figcaption>
    </figure>
  );
}
