import { useSyncExternalStore } from "react";

// Ticks once a minute so "now" markers stay current.
const subscribe = (notify: () => void) => { const timer = setInterval(notify, 60_000); return () => clearInterval(timer); };
const currentMinute = (): number => Math.floor(Date.now() / 60_000) * 60_000;

export const useNow = (): number => useSyncExternalStore(subscribe, currentMinute, () => 0);
