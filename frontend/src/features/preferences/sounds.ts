import type { SoundName } from "./options";

// Each sound is a few short tones made in the browser, so no sound files are loaded.
type Tone = { pitch: number; slideTo?: number; at: number; length: number; wave: OscillatorType; loud: number };
const SOUNDS: Record<SoundName, Tone[]> = {
  chime: [{ pitch: 659, at: 0, length: 0.5, wave: "sine", loud: 0.7 }, { pitch: 988, at: 0.13, length: 0.8, wave: "sine", loud: 0.6 }],
  drop: [{ pitch: 420, slideTo: 980, at: 0, length: 0.16, wave: "sine", loud: 0.9 }, { pitch: 560, slideTo: 1240, at: 0.14, length: 0.14, wave: "sine", loud: 0.5 }],
  wood: [{ pitch: 523, at: 0, length: 0.14, wave: "triangle", loud: 1 }, { pitch: 392, at: 0.12, length: 0.18, wave: "triangle", loud: 0.9 }],
  bell: [{ pitch: 1319, at: 0, length: 1.3, wave: "sine", loud: 0.6 }, { pitch: 2637, at: 0, length: 0.7, wave: "sine", loud: 0.2 }, { pitch: 3520, at: 0, length: 0.35, wave: "sine", loud: 0.1 }],
};

let context: AudioContext | undefined;

export const playSound = async (name: SoundName, volume: number): Promise<void> => {
  context ??= new AudioContext();
  // Browsers stay silent until the person has used the page once.
  if (context.state === "suspended") await context.resume();
  for (const { pitch, slideTo, at, length, wave, loud } of SOUNDS[name]) {
    const [tone, gain, start] = [context.createOscillator(), context.createGain(), context.currentTime + at];
    tone.type = wave;
    tone.frequency.setValueAtTime(pitch, start);
    if (slideTo) tone.frequency.exponentialRampToValueAtTime(slideTo, start + length);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.001, (loud * volume) / 250), start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    tone.connect(gain).connect(context.destination);
    tone.start(start);
    tone.stop(start + length + 0.05);
  }
};

const LAST_KEY = "tendwell-last-sound";

// Plays once even when the app is open in several tabs.
export const announce = (name: SoundName, volume: number): void => {
  if (Date.now() - Number(localStorage.getItem(LAST_KEY)) < 5000) return;
  localStorage.setItem(LAST_KEY, String(Date.now()));
  void playSound(name, volume).catch(() => undefined);
};
