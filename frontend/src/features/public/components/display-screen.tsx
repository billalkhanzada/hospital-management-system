"use client";
import { useQuery } from "@tanstack/react-query";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { KEYS } from "@/constants/query-keys";
import { useLinkToken } from "@/hooks/use-link-token";
import { useNow } from "@/hooks/use-now";
import { useText } from "@/i18n/use-text";
import { brandStyle } from "@/utils/brand";
import { formatTime } from "@/utils/format";
import { fetchDisplay } from "../service";
import type { Display } from "../types";

// A full screen for the waiting-room TV. It shows token numbers and never a name.
export function DisplayScreen() {
  const key = useLinkToken("key");
  const query = useQuery({ queryKey: [KEYS.public, "display", key], queryFn: () => fetchDisplay(key ?? ""), enabled: Boolean(key), refetchInterval: 5000, refetchIntervalInBackground: true });
  if (key === "") return <main className="grid min-h-dvh place-items-center"><EmptyState title="This address is not complete">Create the screen address in Locations and open it here.</EmptyState></main>;
  if (query.isError && !query.data) return <main className="grid min-h-dvh place-items-center"><ErrorState error={query.error} /></main>;
  return query.data ? <Tokens display={query.data} isOffline={query.isError} /> : null;
}

function Tokens({ display, isOffline }: { display: Display; isOffline: boolean }) {
  const { say } = useText();
  const now = useNow();
  const called = display.tokens.filter((token) => token.calledAt).toSorted((a, b) => Date.parse(b.calledAt ?? "") - Date.parse(a.calledAt ?? ""));
  const waiting = display.tokens.filter((token) => !token.calledAt && token.status === "CHECKED_IN");
  const [latest, ...earlier] = called;
  return (
    <main style={brandStyle(display.clinic.brandColor)} className="flex min-h-dvh flex-col bg-deep text-white">
      <header className="flex flex-wrap items-baseline justify-between gap-4 px-[4vw] py-[2.5vh]"><h1 className="text-[clamp(1.25rem,2.4vw,3rem)] font-bold">{display.clinic.name}, {display.location}</h1><p className="text-[clamp(1.25rem,2.4vw,3rem)] font-bold tabular-nums">{formatTime(new Date(now).toISOString(), display.timezone)}</p></header>
      {isOffline && <p role="alert" className="bg-now px-[4vw] py-2 font-semibold text-on-now">{say("No connection. The numbers may be old.")}</p>}
      <div className="grid grow gap-[3vw] px-[4vw] pb-[4vh] lg:grid-cols-[1.6fr_1fr]">
        <section aria-live="polite" className="flex flex-col justify-center rounded-panel bg-deep-raised p-[3vw]">
          <h2 className="text-[clamp(1.1rem,2.2vw,2.6rem)] text-white/80">{say("Now calling")}</h2>
          {latest ? <><p data-testid="called-token" className="text-[clamp(6rem,24vw,26rem)] leading-none font-bold text-now tabular-nums">{latest.tokenNumber}</p><p className="mt-[2vh] text-[clamp(1.25rem,3vw,3.5rem)] font-semibold">{latest.doctor}</p></> : <p className="mt-4 text-[clamp(1.5rem,3vw,3.5rem)] font-semibold">{say("Please wait for your number")}</p>}
        </section>
        <div className="space-y-[4vh]">
          <TokenList title="Called before" items={earlier.slice(0, 4)} />
          <TokenList title="Waiting" items={waiting.slice(0, 8)} />
        </div>
      </div>
    </main>
  );
}

function TokenList({ title, items }: { title: string; items: Display["tokens"] }) {
  const { say } = useText();
  return (
    <section>
      <h2 className="border-b border-white/25 pb-2 text-[clamp(1.1rem,1.8vw,2.2rem)] text-white/80">{say(title)}</h2>
      <ul>{items.map((item) => <li key={item.tokenNumber} className="flex items-baseline justify-between gap-4 border-b border-white/12 py-[1.2vh] text-[clamp(1rem,1.7vw,2rem)]"><span className="font-bold tabular-nums">{item.tokenNumber}</span><span className="truncate text-white/80">{item.doctor}</span></li>)}</ul>
      {!items.length && <p className="py-3 text-white/70">{say("Nobody")}</p>}
    </section>
  );
}
