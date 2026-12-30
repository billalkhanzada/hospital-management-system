import type { CSSProperties } from "react";

type Rgb = [number, number, number];
const read = (hex: string): Rgb => [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16)) as Rgb;
const write = (color: Rgb): string => `#${color.map((part) => Math.round(part).toString(16).padStart(2, "0")).join("")}`;
const mix = (color: Rgb, other: Rgb, share: number): Rgb => color.map((part, index) => part + ((other[index] ?? 0) - part) * share) as Rgb;

// How bright a color looks, from 0 to 1.
const brightness = (color: Rgb): number => {
  const [red = 0, green = 0, blue = 0] = color.map((part) => part / 255).map((value) => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
};

// Makes a color darker for a light page, or brighter for a dark one, until it can be read.
const adjust = (color: Rgb, isDark: boolean): Rgb => {
  let result = color;
  for (let step = 0; step < 30 && (isDark ? brightness(result) < 0.32 : brightness(result) > 0.24); step += 1) {
    result = isDark ? mix(result.map((part) => Math.min(255, part * 1.06 + 2)) as Rgb, [225, 235, 240], 0.05) : mix(result, [10, 24, 32], 0.08);
  }
  return result;
};

// A pale, clear version of a color for soft backgrounds. Brightening it first keeps it from looking gray.
const paleOf = (color: Rgb): string => { const strength = 235 / Math.max(60, ...color); return write(mix(color.map((part) => Math.min(255, part * strength)) as Rgb, [255, 255, 255], 0.87)); };

// Chooses dark or white button text so any brand color stays readable.
const readableOn = (color: Rgb): string => (brightness(color) > 0.29 ? "#14222b" : "#ffffff");

// Colors everything inside an element with the clinic's own color.
export const brandStyle = (hex: string): CSSProperties => ({ "--color-brand": hex, "--color-on-brand": readableOn(read(hex)), "--color-brand-tint": paleOf(read(hex)) }) as CSSProperties;

// The same for the signed-in area, where the theme and the color of the menu can change too.
export const themeColors = (hex: string, isDark: boolean, isMenuColored: boolean): Record<string, string> => {
  const brand = adjust(read(hex), isDark);
  const menu: Record<string, string> = isMenuColored ? { "--color-menu": write(mix(adjust(read(hex), false), [8, 20, 28], 0.35)) } : {};
  return { "--color-brand": write(brand), "--color-on-brand": readableOn(brand), "--color-brand-tint": isDark ? write(mix(brand, [21, 35, 43], 0.8)) : paleOf(brand), ...menu };
};
