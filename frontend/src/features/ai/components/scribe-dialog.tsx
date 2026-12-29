"use client";
import { Mic, Square } from "@/components/ui/icons";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { controlClass } from "@/components/ui/control";
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { useSave } from "@/hooks/use-save";
import { useText } from "@/i18n/use-text";
import { cn } from "@/utils/cn";
import { draftNotes, type NoteDraft } from "../service";
import { listen, type Recognition } from "../speech";

type ScribeDialogProps = { encounterId: string; onDraft: (draft: NoteDraft) => void; onClose: () => void };

// Turns what was said during a visit into a draft note. The doctor checks and saves it.
export function ScribeDialog({ encounterId, onDraft, onClose }: ScribeDialogProps) {
  const { say } = useText();
  const [transcript, setTranscript] = useState("");
  const [language, setLanguage] = useState("ur-PK");
  const [hasConsent, setHasConsent] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const recognition = useRef<Recognition | null>(null);
  const draft = useSave({ save: draftNotes, refresh: [] });
  useEffect(() => () => recognition.current?.stop(), []);
  const start = (): void => {
    setProblem(null);
    recognition.current = listen(language, (text) => setTranscript((current) => `${current}${current && " "}${text}`), (reason) => { setIsListening(false); if (reason) setProblem(reason); });
    if (recognition.current) setIsListening(true);
    else setProblem("This browser cannot listen. Use Chrome or Edge, or type the text.");
  };
  return (
    <Modal title="Write notes with AI" onClose={onClose}>
      <p className="rounded-control bg-warn-tint px-4 py-3 text-sm text-warn">{say("Chrome sends the sound to Google to turn it into text. The text then goes to the AI service of your clinic. Names are not added, but do not say them.")}</p>
      <label className="mt-4 flex items-start gap-3 text-sm font-semibold"><input type="checkbox" checked={hasConsent} onChange={(event) => setHasConsent(event.target.checked)} className="mt-0.5 size-4.5 accent-brand" />{say("The patient agreed to this")}</label>
      <div className="mt-4 flex flex-wrap gap-2">
        <Select aria-label="Spoken language" value={language} disabled={isListening} onChange={(event) => setLanguage(event.target.value)} options={[{ value: "ur-PK", label: "Urdu" }, { value: "en-GB", label: "English" }]} className="w-36" />
        {isListening ? <Button variant="secondary" onClick={() => recognition.current?.stop()}><Square className="size-4" aria-hidden /> Stop listening</Button> : <Button variant="secondary" disabled={!hasConsent} onClick={start}><Mic className="size-4" aria-hidden /> Start listening</Button>}
        {isListening && <span role="status" className="self-center text-sm font-semibold">{say("Listening")}</span>}
      </div>
      {problem && <p role="alert" className="mt-2 text-sm text-bad">{say(problem)}</p>}
      <label className="mt-4 block text-sm font-semibold">{say("What was said")}<textarea dir="auto" rows={7} value={transcript} maxLength={30_000} onChange={(event) => setTranscript(event.target.value)} className={cn(controlClass, "mt-1.5 py-2 font-normal")} /></label>
      <div className="mt-5 flex justify-end gap-2"><Button variant="secondary" onClick={onClose}>Go back</Button><Button disabled={!hasConsent || isListening || transcript.trim().length < 20} isLoading={draft.isPending} onClick={() => draft.mutate({ encounterId, transcript }, { onSuccess: (result) => { onDraft(result); onClose(); } })}>Write draft</Button></div>
    </Modal>
  );
}
