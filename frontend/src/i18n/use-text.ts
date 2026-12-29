"use client";
import { Children, useContext, type ReactNode } from "react";
import { useUiStore } from "@/stores/ui-store";
import { FormTexts, REQUIRED_TEXT } from "./form-language";
import { applyLabels, type Labels } from "./labels";
import { URDU } from "./urdu";

export type Language = "EN" | "UR";

// Short sentences around a name or a number. The name or number itself stays as it is.
const PATTERNS: [RegExp, string][] = [
  [/^Dr\. /, "ڈاکٹر "], [/^Hello, (.+)$/, "خوش آمدید، $1"], [/^(\d+) minutes$/, "$1 منٹ"], [/^(\d+) completed, (\d+) no-shows$/, "$1 مکمل، $2 نہیں آئے"],
  [/^([\d,]+) open invoices$/, "$1 ادا طلب بل"], [/^(\d+) of (\d+)$/, "$2 میں سے $1"], [/^waiting (\d+) min$/, "$1 منٹ سے منتظر"],
  [/^Approved visits left: (\d+)\.$/, "منظور شدہ باقی معائنے: $1"], [/^(\d+) failed$/, "$1 ناکام"], [/^Instead of (.+)$/, "$1 کی جگہ"], [/^The other system answered (\d+)\.$/, "دوسرے سسٹم نے جواب دیا: $1"],
  [/^(.+), all my locations$/, "$1، میری تمام شاخیں"], [/^(.+) is required$/, "یہ خانہ ضروری ہے"],
];

// Finds the text in the chosen language and keeps spaces around it.
export const translate = (language: Language, text: string, labels: Labels | null = null): string => {
  const core = text.trim();
  // Only texts of the app itself get the clinic's words, never something a person typed.
  if (language === "EN") return labels && Object.hasOwn(URDU, core) ? applyLabels(text, labels) : text;
  const found = URDU[core];
  if (found) return text.replace(core, () => found);
  const pattern = PATTERNS.find(([match]) => match.test(core));
  return pattern ? core.replace(...pattern) : text;
};

export const useLanguage = (): Language => useUiStore((state) => state.language);

// Returns a function that translates plain text inside any content.
export const useText = () => {
  const language = useLanguage();
  const labels = useUiStore((state) => state.labels);
  const formTexts = useContext(FormTexts);
  const say = (text: string): string => formTexts?.[text.trim()] ?? (formTexts && / is required$/.test(text) ? formTexts[REQUIRED_TEXT] : undefined) ?? translate(language, text, labels);
  const show = (content: ReactNode): ReactNode => (language === "EN" && !labels && !formTexts ? content : typeof content === "string" ? say(content) : Array.isArray(content) ? Children.map(content, (part: ReactNode) => (typeof part === "string" ? say(part) : part)) : content);
  return { language, say, show };
};
