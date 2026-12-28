import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { QueryName } from "@/constants/query-keys";
import { toApiError } from "@/lib/api";
import { toast } from "@/stores/toast-store";

type SaveOptions<Input, Result> = {
  save: (input: Input) => Promise<Result>;
  // Lists that show old data after this change.
  refresh: QueryName[];
  success?: string;
  // Forms show errors next to the fields, so they turn the toast off.
  showError?: boolean;
};

// Runs a change, refreshes affected data and reports the result.
export const useSave = <Input = void, Result = void>({ save, refresh, success, showError = true }: SaveOptions<Input, Result>) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: save,
    onSuccess: async () => {
      if (success) toast.success(success);
      await Promise.all(refresh.map((name) => queryClient.invalidateQueries({ queryKey: [name] })));
    },
    onError: (error) => { if (showError) toast.error(toApiError(error).message); },
  });
};
