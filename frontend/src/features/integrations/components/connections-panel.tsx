"use client";
import { useQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Panel } from "@/components/ui/panel";
import { KEYS } from "@/constants/query-keys";
import { fetchAiStatus } from "@/features/ai/service";
import { usePermissions } from "@/features/auth/hooks";
import { useText } from "@/i18n/use-text";

// Shows whether AI writing help works. The key itself lives on the server.
export function ConnectionsPanel() {
  const { say } = useText();
  const { can } = usePermissions();
  const { data: ai } = useQuery({ queryKey: [KEYS.ai], queryFn: fetchAiStatus, enabled: can("ai.use") });
  if (!ai) return null;
  const about = !ai.isConnected ? "The person who runs the server adds this key." : ai.isClinicalOn ? "AI may read patient records." : "It may not read patient records on this server.";
  return (
    <Panel title="AI writing help" className="mb-5">
      <p className="flex items-center gap-2 font-semibold">OpenRouter <Badge tone={ai.isConnected ? "good" : "neutral"}>{ai.isConnected ? "Key added" : "Not connected"}</Badge></p>
      <p className="text-sm text-ink-soft">{say(about)} <span dir="ltr">{ai.model}</span></p>
    </Panel>
  );
}
