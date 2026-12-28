"use client";
import { useText } from "@/i18n/use-text";
import type { Prescription } from "../service";

// Lists medicines in one readable line each. Urdu instructions keep their own direction.
export function MedicineList({ items }: { items: Prescription["items"] }) {
  const { say } = useText();
  return (
    <ul className="space-y-1.5">
      {items.map((item) => <li key={item.id}><span className="font-semibold">{item.medicine} {item.dosage}</span><span className="text-ink-soft">, {item.frequency.toLowerCase()} {say("for")} {item.durationDays} {say(item.durationDays === 1 ? "day" : "days")}{item.instructions && <>. <bdi>{item.instructions}</bdi></>}</span></li>)}
    </ul>
  );
}
