"use client";
import { ExternalLink } from "@/components/ui/icons";
import { useText } from "@/i18n/use-text";

export type PlannedExercise = { exerciseId: string; name: string; instructions: string; videoUrl: string | null; sets: number; repetitions: number; frequency: string };

// Lists home exercises. Videos stay on their own website and open in a new tab.
export function ExerciseList({ items }: { items: PlannedExercise[] }) {
  const { say } = useText();
  return (
    <ul className="space-y-4">
      {items.map((item) => (
        <li key={item.exerciseId}>
          <p className="font-semibold">{item.name}</p>
          <p className="text-sm text-ink-soft">{item.sets} {say("sets of")} {item.repetitions}, {item.frequency}</p><p className="mt-0.5 whitespace-pre-line">{item.instructions}</p>
          {item.videoUrl && <a href={item.videoUrl} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:underline">{say("Watch the video")} <ExternalLink className="size-3.5" aria-hidden /></a>}
        </li>
      ))}
    </ul>
  );
}
