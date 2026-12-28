import { keepPreviousData, QueryClient } from "@tanstack/react-query";
import { toApiError } from "./api";

// Retries only network and server failures, never permission or validation errors.
const shouldRetry = (count: number, error: unknown): boolean => {
  const { status } = toApiError(error);
  return count < 2 && (status === 0 || status >= 500);
};

export const createQueryClient = () =>
  new QueryClient({ defaultOptions: { queries: { staleTime: 20_000, retry: shouldRetry, placeholderData: keepPreviousData }, mutations: { retry: false } } });
