import type { Option } from "@/constants/labels";

export type Preferences = {
  theme: "light" | "dark" | "auto"; menu: "start" | "end" | "top" | "bottom"; menuColor: "deep" | "brand" | "light"; header: "top" | "bottom";
  // null keeps the color of the clinic.
  accent: string | null;
  font: "grotesk" | "hyperlegible" | "lexend" | "plex" | "system"; size: "small" | "normal" | "large" | "huge";
  motion: "full" | "calm"; sound: "off" | SoundName; volume: number;
};
export type SoundName = "chime" | "drop" | "wood" | "bell";

export const DEFAULTS: Preferences = { theme: "light", menu: "start", menuColor: "light", header: "top", accent: null, font: "grotesk", size: "normal", motion: "full", sound: "chime", volume: 60 };

type Choices<K extends keyof Preferences> = (Option & { value: Preferences[K] })[];
export const THEMES: Choices<"theme"> = [{ value: "light", label: "Light" }, { value: "dark", label: "Dark" }, { value: "auto", label: "Same as device" }];
export const MENU_COLORS: Choices<"menuColor"> = [{ value: "light", label: "Light" }, { value: "deep", label: "Night blue" }, { value: "brand", label: "Main color" }];
export const HEADERS: Choices<"header"> = [{ value: "top", label: "Top" }, { value: "bottom", label: "Bottom" }];
export const SIZES: Choices<"size"> = [{ value: "small", label: "Small" }, { value: "normal", label: "Normal" }, { value: "large", label: "Large" }, { value: "huge", label: "Very large" }];
export const MOTIONS: Choices<"motion"> = [{ value: "full", label: "Smooth" }, { value: "calm", label: "None" }];
export const SOUNDS: Choices<"sound"> = [{ value: "off", label: "No sound" }, { value: "chime", label: "Chime" }, { value: "drop", label: "Water drop" }, { value: "wood", label: "Wood" }, { value: "bell", label: "Desk bell" }];
export const FONTS: (Option & { value: Preferences["font"]; note: string })[] = [
  { value: "grotesk", label: "Schibsted Grotesk", note: "The Caremint look" }, { value: "hyperlegible", label: "Atkinson Hyperlegible", note: "Letters are easy to tell apart" }, { value: "lexend", label: "Lexend", note: "Wide and calm to read" },
  { value: "plex", label: "IBM Plex Sans", note: "Narrow, more text fits" }, { value: "system", label: "Device font", note: "The font of this computer or phone" },
];
export const ACCENTS: { hex: string; label: string }[] = [
  { hex: "#0f6e6e", label: "Lagoon" }, { hex: "#1f5fbf", label: "Cobalt" }, { hex: "#5a4fb0", label: "Iris" }, { hex: "#a13d6b", label: "Mulberry" }, { hex: "#b2432f", label: "Brick" }, { hex: "#8a5a00", label: "Bronze" }, { hex: "#2f6b3a", label: "Fern" }, { hex: "#3d4a57", label: "Slate" },
];
const TEXT_SCALE: Record<Preferences["size"], string> = { small: "93.75%", normal: "100%", large: "112.5%", huge: "125%" };

export const DISPLAY_KEY = "caremint-display";

// Puts the choices on the page. The small script in the root layout does the same before the first paint.
export const paintPreferences = ({ theme, font, size, motion, menuColor }: Pick<Preferences, "theme" | "font" | "size" | "motion" | "menuColor">, isDark: boolean, colors: Record<string, string>): (() => void) => {
  const root = document.documentElement;
  const [marks, styles] = [{ theme: isDark ? "dark" : "light", font, menu: menuColor, motion }, { ...colors, "font-size": TEXT_SCALE[size] }];
  Object.assign(root.dataset, marks);
  for (const [name, value] of Object.entries(styles)) root.style.setProperty(name, value);
  // With "same as device" the colors can be wrong on the next visit, so only fixed themes are kept.
  localStorage.setItem(DISPLAY_KEY, JSON.stringify({ marks, styles, isAuto: theme === "auto" }));
  return () => {
    for (const name of Object.keys(marks)) delete root.dataset[name];
    for (const name of Object.keys(styles)) root.style.removeProperty(name);
  };
};

// Runs before the first paint so a dark screen never flashes white. Pages for patients keep the clinic's own look.
export const FIRST_PAINT = `try{if(!/^\\/(login|signup|forgot-password|reset-password|portal|c|form|feedback|display|my-appointment)(\\/|$)/.test(location.pathname)){var p=JSON.parse(localStorage.getItem("${DISPLAY_KEY}")||"null"),r=document.documentElement;if(p){Object.assign(r.dataset,p.marks);if(p.isAuto)r.dataset.theme=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";for(var k in p.styles)r.style.setProperty(k,p.styles[k])}}}catch(e){}`;
