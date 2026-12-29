import { useSyncExternalStore } from "react";

const subscribe = (onChange: () => void): (() => void) => { window.addEventListener("hashchange", onChange); return () => window.removeEventListener("hashchange", onChange); };

// Reads a private token after the # sign, which browsers never send to a server.
// Returns undefined until the page runs in the browser, and "" when there is no token.
export const useLinkToken = (name = "token"): string | undefined =>
  useSyncExternalStore(subscribe, () => new URLSearchParams(window.location.hash.slice(1)).get(name) ?? "", () => undefined);
