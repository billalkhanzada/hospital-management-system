// The browser's own speech recognition. TypeScript has no types for it yet.
type SpeechResult = { isFinal: boolean; 0: { transcript: string } };
type SpeechResultEvent = { resultIndex: number; results: { length: number; [index: number]: SpeechResult } };
export type Recognition = { lang: string; continuous: boolean; interimResults: boolean; onresult: ((event: SpeechResultEvent) => void) | null; onend: (() => void) | null; onerror: ((event: { error: string }) => void) | null; start: () => void; stop: () => void };
type SpeechWindow = Window & { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };

// Starts listening and passes on each finished sentence. Returns null when the browser cannot listen.
export const listen = (language: string, onText: (text: string) => void, onStop: (problem?: string) => void): Recognition | null => {
  const Speech = (window as SpeechWindow).SpeechRecognition ?? (window as SpeechWindow).webkitSpeechRecognition;
  if (!Speech) return null;
  const recognition = new Speech();
  Object.assign(recognition, { lang: language, continuous: true, interimResults: false });
  recognition.onresult = (event) => { for (let index = event.resultIndex; index < event.results.length; index += 1) { const result = event.results[index]; if (result?.isFinal) onText(result[0].transcript.trim()); } };
  recognition.onerror = (event) => onStop(event.error === "not-allowed" ? "Allow the microphone in your browser first." : "Listening stopped. Start again or type the text.");
  recognition.onend = () => onStop();
  recognition.start();
  return recognition;
};
