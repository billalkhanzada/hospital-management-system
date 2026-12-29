"use client";
import type { UseQueryResult } from "@tanstack/react-query";
import { CloudOff, Inbox, Lock, TriangleAlert } from "@/components/ui/icons";
import type { ReactNode } from "react";
import { useText } from "@/i18n/use-text";
import { toApiError } from "@/lib/api";
import { cn } from "@/utils/cn";
import { Button } from "./button";

export const Skeleton = ({ className }: { className?: string }) => <div className={cn("animate-pulse rounded-control bg-ink/8", className)} />;

export function SkeletonRows({ rows = 5 }: { rows?: number }) {
  return <div role="status" aria-label="Loading" className="space-y-3 p-5">{Array.from({ length: rows }, (_, index) => <Skeleton key={index} className="h-10" />)}</div>;
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  const { say, show } = useText();
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <span className="tile mb-4 size-14 text-on-brand [--tile:var(--color-brand)]"><Inbox className="size-8" aria-hidden /></span>
      <p className="font-semibold">{say(title)}</p>
      {children && <p className="mt-1 max-w-sm text-sm text-ink-soft">{show(children)}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

// Explains permission, connection and server problems differently.
export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const { say } = useText();
  const { status, message } = toApiError(error);
  const Icon = status === 403 ? Lock : status === 0 ? CloudOff : TriangleAlert;
  const title = status === 403 ? "You do not have access to this" : status === 404 ? "This record was not found" : status === 0 ? "No connection to the clinic server" : "This could not be loaded";
  return (
    <div role="alert" className="flex flex-col items-center px-6 py-12 text-center">
      <span className="tile mb-4 size-14 text-on-bad [--tile:var(--color-bad)]"><Icon className="size-8" aria-hidden /></span>
      <p className="font-semibold">{say(title)}</p>
      <p className="mt-1 max-w-sm text-sm text-ink-soft">{say(message)}</p>
      {onRetry && status !== 403 && status !== 404 && <Button variant="secondary" size="sm" className="mt-4" onClick={onRetry}>Try again</Button>}
    </div>
  );
}

type QueryViewProps<T> = { query: UseQueryResult<T>; children: (data: T) => ReactNode; skeleton?: ReactNode; isEmpty?: (data: T) => boolean; empty?: ReactNode };

// Handles loading, refreshing, empty and error states for every API screen.
export function QueryView<T>({ query, children, skeleton = <SkeletonRows />, isEmpty, empty }: QueryViewProps<T>) {
  const { say } = useText();
  if (query.isPending) return skeleton;
  if (query.isError && (query.data === undefined || toApiError(query.error).status === 403)) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  const data = query.data as T;
  return (
    <div className="relative">
      {query.isFetching && <div role="status" aria-label="Refreshing" className="absolute inset-x-0 top-0 z-10 h-0.5 overflow-hidden"><div className="h-full w-1/3 animate-loading-bar bg-brand" /></div>}
      {query.isError && <p role="alert" className="border-b border-line bg-warn-tint px-5 py-2 text-sm text-warn">{say("This may be out of date.")}{" "}{toApiError(query.error).message}</p>}
      {isEmpty?.(data) ? empty : children(data)}
    </div>
  );
}
