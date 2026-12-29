"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Check, Play } from "@/components/ui/icons";
import { PageHeader, Panel } from "@/components/ui/panel";
import { useCurrentUser } from "@/features/auth/hooks";
import { useText } from "@/i18n/use-text";
import { cn } from "@/utils/cn";
import { useSavePreferences, usePreferences } from "../hooks";
import { ACCENTS, DEFAULTS, FONTS, HEADERS, MENU_COLORS, MOTIONS, SIZES, SOUNDS, THEMES, type Preferences } from "../options";
import { playSound } from "../sounds";
import { KeyChoice, PictureChoice } from "./choices";
import { FramePicture, ThemePicture } from "./pictures";

const FONT_STYLES: Record<Preferences["font"], string> = { grotesk: "var(--font-app)", hyperlegible: "var(--font-hyperlegible)", lexend: "var(--font-lexend)", plex: "var(--font-plex)", system: "system-ui" };

// Every person sets up the screen for themself. A change shows at once and needs no save button.
export function PreferencesScreen() {
  const { language } = useText();
  const save = useSavePreferences();
  const { theme, menu, menuColor, header, size, motion } = usePreferences();
  const [isResetting, setIsResetting] = useState(false);
  // In Urdu the page starts on the right, so the two sides change their names.
  const [startSide, endSide] = language === "UR" ? ["Right side", "Left side"] : ["Left side", "Right side"];
  return (
    <>
      <PageHeader title="Display and sound" description="Only you see these choices. They are saved to your account as you make them." actions={<Button variant="secondary" onClick={() => setIsResetting(true)}>Use the standard look</Button>} />
      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-2">
        <Panel title="Layout">
          <div className="space-y-6">
            <PictureChoice label="Menu position" hint="On a phone the menu always opens from the menu button." options={[{ value: "start", label: startSide ?? "" }, { value: "end", label: endSide ?? "" }, { value: "top", label: "Top" }, { value: "bottom", label: "Bottom" }]} className="grid-cols-2 sm:grid-cols-4" value={menu} onChange={(value) => save({ menu: value })} picture={(value) => <FramePicture menu={value} header={header} />} />
            <KeyChoice label="Position of the bar with location and account" options={HEADERS} value={header} onChange={(value) => save({ header: value })} />
            <KeyChoice label="Menu color" options={MENU_COLORS} value={menuColor} onChange={(value) => save({ menuColor: value })} />
          </div>
        </Panel>
        <Panel title="Theme and color">
          <div className="space-y-6">
            <PictureChoice label="Theme" options={THEMES} value={theme} onChange={(value) => save({ theme: value })} picture={(value) => <ThemePicture theme={value} />} />
            <AccentChoice />
          </div>
        </Panel>
        <Panel title="Text">
          <div className="space-y-6">
            <FontChoice />
            <KeyChoice label="Text size" options={SIZES} value={size} onChange={(value) => save({ size: value })} />
          </div>
        </Panel>
        <Panel title="Sound and movement">
          <div className="space-y-6">
            <SoundChoice />
            <KeyChoice label="Movement on screen" hint="Choose None if movement disturbs you or the computer is slow." options={MOTIONS} value={motion} onChange={(value) => save({ motion: value })} />
          </div>
        </Panel>
      </div>
      {isResetting && <ConfirmDialog title="Use the standard look?" confirmLabel="Use the standard look" onClose={() => setIsResetting(false)} onConfirm={() => { save(DEFAULTS); setIsResetting(false); }}>Your layout, colors, text and sound choices are replaced.</ConfirmDialog>}
    </>
  );
}

// The clinic's color comes first. A person may choose another one for their own screen.
function AccentChoice() {
  const { say } = useText();
  const save = useSavePreferences();
  const { accent } = usePreferences();
  const { organization } = useCurrentUser();
  const isCustom = accent !== null && !ACCENTS.some(({ hex }) => hex === accent);
  const swatch = "relative grid size-10 cursor-pointer place-items-center rounded-full has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-brand tile";
  return (
    <fieldset>
      <legend className="mb-2.5 text-sm font-semibold">{say("Main color")}</legend>
      <div className="flex flex-wrap items-center gap-3">
        {[{ hex: null, label: "Color of the clinic" }, ...ACCENTS].map(({ hex, label }) => (
          <label key={label} title={say(label)} style={{ "--tile": hex ?? organization.brandColor } as React.CSSProperties} className={cn(swatch, accent === hex && "outline-[2.5px] outline-offset-3 outline-ink")}>
            <input type="radio" name="accent" aria-label={say(label)} checked={accent === hex} onChange={() => save({ accent: hex })} className="sr-only" />
            {accent === hex && <Check className="size-4 text-white drop-shadow-[0_1px_1px_rgb(0_0_0/0.7)]" aria-hidden />}
          </label>
        ))}
        <label style={{ "--tile": accent ?? undefined } as React.CSSProperties} className={cn("relative flex h-10 cursor-pointer items-center rounded-full px-4 text-sm font-semibold has-focus-visible:outline-2 has-focus-visible:outline-brand", isCustom ? "tile text-white outline-[2.5px] outline-offset-3 outline-ink [text-shadow:0_1px_1px_rgb(0_0_0/0.7)]" : "bg-surface shadow-key-plain hover:bg-canvas")}>
          {say("Own color")}
          <input type="color" aria-label={say("Own color")} value={accent ?? organization.brandColor} onChange={(event) => save({ accent: event.target.value })} className="absolute inset-0 size-full cursor-pointer opacity-0" />
        </label>
      </div>
      <p className="mt-3 text-[0.8125rem] text-ink-faint">{say("Very light or dark colors are adjusted a little so text stays readable.")}</p>
    </fieldset>
  );
}

function FontChoice() {
  const { say } = useText();
  const save = useSavePreferences();
  const { font } = usePreferences();
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-semibold">{say("Font")}</legend>
      <div className="divide-y divide-line overflow-hidden rounded-[12px] shadow-key-plain">
        {FONTS.map((item) => (
          <label key={item.value} className={cn("flex cursor-pointer items-center gap-4 px-4 py-2.5 has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-brand", font === item.value ? "bg-brand-tint" : "hover:bg-canvas")}>
            <input type="radio" name="font" checked={font === item.value} onChange={() => save({ font: item.value })} className="sr-only" />
            <span style={{ fontFamily: FONT_STYLES[item.value] }} className="w-10 shrink-0 text-2xl leading-none font-bold" aria-hidden>Ag</span>
            <span className="min-w-0 grow"><span style={{ fontFamily: FONT_STYLES[item.value] }} className="block font-semibold">{say(item.label)}</span><span className="block text-[0.8125rem] text-ink-soft">{say(item.note)}</span></span>
            {font === item.value && <Check className="size-4 shrink-0 text-brand" aria-hidden />}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function SoundChoice() {
  const { say } = useText();
  const save = useSavePreferences();
  const { sound, volume } = usePreferences();
  const play = (name = sound, level = volume): void => { if (name !== "off") void playSound(name, level).catch(() => undefined); };
  return (
    <div className="space-y-5">
      <KeyChoice label="Sound for new notifications" options={SOUNDS} value={sound} onChange={(value) => { save({ sound: value }); play(value); }} />
      <div className="flex items-end gap-4">
        <label className="min-w-0 grow text-sm font-semibold sm:max-w-72">
          {say("Volume")}
          <input type="range" min={10} max={100} step={10} value={volume} disabled={sound === "off"} onChange={(event) => save({ volume: Number(event.target.value) })} onPointerUp={() => play()} className="mt-2 block h-6 w-full accent-brand disabled:opacity-50" />
        </label>
        <Button variant="secondary" size="sm" disabled={sound === "off"} onClick={() => play()}><Play className="size-3.5" aria-hidden /> Play</Button>
      </div>
    </div>
  );
}
