import { useQuery } from "@tanstack/react-query";
import { KEYS } from "@/constants/query-keys";
import { usePermissions } from "@/features/auth/hooks";
import { getJson, postJson } from "@/lib/api";

export type AiStatus = { isConnected: boolean; isClinicalOn: boolean; model: string };
export type NoteDraft = { chiefComplaint: string; symptoms: string; notes: string };

export const fetchAiStatus = () => getJson<AiStatus>("/ai");
export const draftNotes = ({ encounterId, transcript }: { encounterId: string; transcript: string }) => postJson<NoteDraft>(`/encounters/${encounterId}/ai-draft`, { transcript });

// True only when AI is connected and may be used for patient records.
export const useClinicalAi = (): boolean => {
  const { can } = usePermissions();
  const { data } = useQuery({ queryKey: [KEYS.ai], queryFn: fetchAiStatus, enabled: can("ai.use") });
  return Boolean(data?.isConnected && data.isClinicalOn);
};
