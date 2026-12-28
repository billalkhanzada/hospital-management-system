"use client";
import { Children, type ReactNode } from "react";
import { useUiStore } from "@/stores/ui-store";
import { URDU } from "./urdu";

export type Language = "EN" | "UR";

// Finds the text in the chosen language and keeps spaces around it.
export const translate = (language: Language, text: string): string => {
  if (language === "EN") return text;
  const core = text.trim();
  const found = URDU[core];
  return found ? text.replace(core, found) : text;
};

export const useLanguage = (): Language => useUiStore((state) => state.language);

// Returns a function that translates plain text inside any content.
export const useText = () => {
  const language = useLanguage();
  const say = (text: string): string => translate(language, text);
  const show = (content: ReactNode): ReactNode => (language === "EN" ? content : typeof content === "string" ? say(content) : Array.isArray(content) ? Children.map(content, (part: ReactNode) => (typeof part === "string" ? say(part) : part)) : content);
  return { language, say, show };
};
