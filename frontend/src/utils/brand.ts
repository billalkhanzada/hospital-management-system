import type { CSSProperties } from "react";

// Chooses dark or white button text so any brand color stays readable.
const readableOn = (hex: string): string => {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16) / 255).map((value) => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue > 0.3 ? "#14222b" : "#ffffff";
};

// Colors everything inside an element with the clinic's own color.
export const brandStyle = (hex: string): CSSProperties => ({ "--color-brand": hex, "--color-on-brand": readableOn(hex) }) as CSSProperties;
