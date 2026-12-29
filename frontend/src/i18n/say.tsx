"use client";
import { useText } from "./use-text";

// Text in the clinic's own words for places that cannot call a hook, such as server layouts and column lists.
export const Say = ({ text }: { text: string }) => useText().say(text);
