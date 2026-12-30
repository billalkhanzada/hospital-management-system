"use client";
import { useField } from "formik";
import { useText } from "@/i18n/use-text";
import { TextField } from "./fields";

const CHOICES = ["#12506b", "#1f6f5c", "#2f6b3c", "#8a4b16", "#a3324b", "#7a2f5b", "#4a4b8f", "#2b5fa8"];

// A brand color: pick one from the row, open the color window, or type a code.
export function ColorField({ name, label, hint }: { name: string; label: string; hint?: string }) {
  const { say } = useText();
  const [{ value }, , { setValue }] = useField<string>(name);
  const current = /^#[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : "#12506b";
  return (
    <div>
      <div className="flex items-end gap-2">
        <TextField name={name} label={label} hint={hint} required className="grow" maxLength={7} />
        <input type="color" aria-label={say("Open the color window")} value={current} onChange={(event) => void setValue(event.target.value)} className={`size-10 shrink-0 cursor-pointer rounded-control border border-line bg-surface p-1 ${hint ? "mb-6" : ""}`} />
      </div>
      <div className="mt-2.5 flex flex-wrap gap-2">
        {CHOICES.map((color) => <button key={color} type="button" aria-label={`${say("Color")} ${color}`} aria-pressed={color === current} onClick={() => void setValue(color)} style={{ backgroundColor: color }} className="size-8 rounded-full ring-offset-2 ring-offset-surface aria-pressed:ring-2 aria-pressed:ring-ink pointer-coarse:size-10" />)}
      </div>
    </div>
  );
}
