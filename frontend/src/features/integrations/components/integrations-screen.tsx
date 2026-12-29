"use client";
import { PageHeader } from "@/components/ui/panel";
import { ApiKeysPanel } from "./api-keys-panel";
import { ConnectionsPanel } from "./connections-panel";
import { SystemsPanel } from "./systems-panel";

export function IntegrationsScreen() {
  return <><PageHeader title="Integrations" /><ConnectionsPanel /><ApiKeysPanel /><SystemsPanel /></>;
}
