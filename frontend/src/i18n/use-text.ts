"use client";
import { Children, type ReactNode } from "react";
import { useUiStore } from "@/stores/ui-store";
import { URDU } from "./urdu";

export type Language = "EN" | "UR";

// Short sentences around a name or a number. The name or number itself stays as it is.
const PATTERNS: [RegExp, string][] = [
  [/^Dr\. /, "ڈاکٹر "], [/^Hello, (.+)$/, "خوش آمدید، $1"], [/^(\d+) minutes$/, "$1 منٹ"], [/^(\d+) no-shows$/, "$1 نہیں آئے"],
  [/^([\d,]+) open invoices$/, "$1 ادا طلب بل"], [/^(\d+) of (\d+)$/, "$2 میں سے $1"], [/^waiting (\d+) min$/, "$1 منٹ سے منتظر"],
  [/^(.+), all my locations$/, "$1، میری تمام شاخیں"], [/^(.+) is required$/, "یہ خانہ ضروری ہے"],
];

// Finds the text in the chosen language and keeps spaces around it.
export const translate = (language: Language, text: string): string => {
  if (language === "EN") return text;
  const core = text.trim();
  const found = URDU[core];
  if (found) return text.replace(core, () => found);
  const pattern = PATTERNS.find(([match]) => match.test(core));
  return pattern ? core.replace(...pattern) : text;
};

export const useLanguage = (): Language => useUiStore((state) => state.language);

// Returns a function that translates plain text inside any content.
export const useText = () => {
  const language = useLanguage();
  const say = (text: string): string => translate(language, text);
  const show = (content: ReactNode): ReactNode => (language === "EN" ? content : typeof content === "string" ? say(content) : Array.isArray(content) ? Children.map(content, (part: ReactNode) => (typeof part === "string" ? say(part) : part)) : content);
  return { language, say, show };
};
