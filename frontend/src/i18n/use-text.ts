"use client";
import { Children, useContext, type ReactNode } from "react";
import { useUiStore } from "@/stores/ui-store";
import { APP_TEXTS } from "./app-texts";
import { FormTexts, REQUIRED_TEXT } from "./form-language";
import { applyLabels } from "./labels";

// Returns functions that show app text in the clinic's own words, or in the language chosen for a form.
export const useText = () => {
  const labels = useUiStore((state) => state.labels);
  const formTexts = useContext(FormTexts);
  const say = (text: string): string => {
    const translated = formTexts?.[text.trim()] ?? (formTexts && / is required$/.test(text) ? formTexts[REQUIRED_TEXT] : undefined);
    // Only texts of the app itself get the clinic's words, never something a person typed.
    return translated ?? (labels && APP_TEXTS.has(text.trim()) ? applyLabels(text, labels) : text);
  };
  const show = (content: ReactNode): ReactNode => (!labels && !formTexts ? content : typeof content === "string" ? say(content) : Array.isArray(content) ? Children.map(content, (part: ReactNode) => (typeof part === "string" ? say(part) : part)) : content);
  return { say, show };
};
