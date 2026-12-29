"use client";
import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { EmptyState, QueryView } from "@/components/ui/states";
import { KEYS } from "@/constants/query-keys";
import { useLinkToken } from "@/hooks/use-link-token";
import type { Labels } from "@/i18n/labels";
import { ClinicFrame } from "./clinic-frame";

type Clinic = { name: string; brandColor: string; labels?: Labels | null };
type LinkPageProps<T> = { kind: string; load: (token: string) => Promise<T>; clinicOf: (data: T) => Clinic; children: (data: T, token: string) => ReactNode };

// Opens a page that belongs to one private link from a message.
export function LinkPage<T>({ kind, load, clinicOf, children }: LinkPageProps<T>) {
  const token = useLinkToken();
  const query = useQuery({ queryKey: [KEYS.public, kind, token], queryFn: () => load(token ?? ""), enabled: Boolean(token), refetchOnWindowFocus: false });
  if (token === "") return <main className="grid min-h-dvh place-items-center"><EmptyState title="This link is not complete">Open the full link from the message the clinic sent you.</EmptyState></main>;
  const clinic = query.data && clinicOf(query.data);
  return <ClinicFrame name={clinic?.name ?? ""} brandColor={clinic?.brandColor ?? "#12506b"} labels={clinic?.labels}><QueryView query={query}>{(data) => children(data, token ?? "")}</QueryView></ClinicFrame>;
}
