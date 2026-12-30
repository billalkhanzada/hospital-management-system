"use client";
import { useQuery } from "@tanstack/react-query";
import { useField } from "formik";
import { TextField } from "@/components/forms/fields";
import { KEYS } from "@/constants/query-keys";
import { useDebounced } from "@/hooks/use-debounced";
import { useText } from "@/i18n/use-text";
import { cn } from "@/utils/cn";
import { checkEmail, type EmailCheck } from "../service";

const TONES: Record<EmailCheck["result"], string> = { EXISTS: "text-good", UNSURE: "text-warn", MISSING: "text-bad" };

// An email field that asks the mail server of the address whether the mailbox exists.
export function CheckedEmailField({ name, label, hint }: { name: string; label: string; hint?: string }) {
  const { say } = useText();
  const [{ value }, { error }] = useField<string>(name);
  const email = useDebounced(value.trim().toLowerCase(), 800);
  const isReady = Boolean(email) && !error && email === value.trim().toLowerCase();
  const { data, isFetching } = useQuery({ queryKey: [KEYS.platform, "email", email], queryFn: ({ signal }) => checkEmail(email, signal), enabled: isReady, staleTime: 5 * 60_000, retry: false, placeholderData: undefined });
  return (
    <div>
      <TextField name={name} label={label} type="email" autoComplete="off" required hint={hint} />
      <p role="status" className={cn("text-[0.8125rem]", isReady && "mt-1", !isFetching && data ? TONES[data.result] : "text-ink-soft")}>{isReady && (isFetching ? say("Checking the mailbox") : data && say(data.message))}</p>
    </div>
  );
}
