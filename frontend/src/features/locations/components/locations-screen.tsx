"use client";
import { useText } from "@/i18n/use-text";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { PageHeader, Panel } from "@/components/ui/panel";
import { EmptyState, QueryView } from "@/components/ui/states";
import { WEEK_ORDER, WEEKDAYS } from "@/constants/labels";
import { KEYS } from "@/constants/query-keys";
import { usePermissions } from "@/features/auth/hooks";
import { useSave } from "@/hooks/use-save";
import { clock } from "@/utils/format";
import { fetchLocations, setLocationStatus } from "../service";
import type { Location } from "../types";
import { LocationFormDialog } from "./location-form";
import { ScreenDialog } from "./screen-dialog";

export function LocationsScreen() {
  const { say } = useText();
  const { can } = usePermissions();
  const [editing, setEditing] = useState<Location | "new" | null>(null);
  const [switching, setSwitching] = useState<Location | null>(null);
  const [screenFor, setScreenFor] = useState<Location | null>(null);
  const query = useQuery({ queryKey: [KEYS.locations], queryFn: fetchLocations });
  const setStatus = useSave({ save: setLocationStatus, refresh: [KEYS.locations, KEYS.me], success: "Location updated" });
  const addButton = can("locations.manage") && <Button onClick={() => setEditing("new")}>New location</Button>;
  return (
    <>
      <PageHeader title="Locations" actions={addButton} />
      <QueryView query={query} isEmpty={(data) => !data.length} empty={<Panel><EmptyState title="No locations yet" action={addButton}>Add your first clinic location to start booking.</EmptyState></Panel>}>
        {(locations) => (
          <div className="grid grid-cols-1 items-start gap-5 md:grid-cols-2 2xl:grid-cols-3">
            {locations.map((location) => (
              <Panel key={location.id} title={location.name} actions={<Badge tone={location.isActive ? "good" : "neutral"}>{location.isActive ? "Active" : "Inactive"}</Badge>}>
                <p className="text-ink-soft">{[location.address, location.city].filter(Boolean).join(", ") || "No address"}</p><p className="text-ink-soft">{location.phone ?? "No phone"}</p>
                <p className="mt-1 text-sm text-ink-faint">{location.code}, {location._count.users}{" "}{say("staff,")}{" "}{location.timezone.replaceAll("_", " ")}</p>
                <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-5 gap-y-1 border-t border-line pt-4 text-sm">
                  {WEEK_ORDER.map((weekday) => { const hours = location.hours.find((item) => item.weekday === weekday); return <div key={weekday} className="contents"><dt className="text-ink-soft">{WEEKDAYS[weekday]}</dt><dd>{hours ? `${clock(hours.opensAt)} to ${clock(hours.closesAt)}` : <span className="text-ink-faint">{say("Closed")}</span>}</dd></div>; })}
                </dl>
                {can("locations.manage") && <div className="mt-5 flex flex-wrap gap-2"><Button size="sm" variant="secondary" aria-label={`Edit ${location.name}`} onClick={() => setEditing(location)}>Edit</Button><Button size="sm" variant="secondary" aria-label={`Waiting room screen for ${location.name}`} onClick={() => setScreenFor(location)}>Waiting room screen</Button><Button size="sm" variant="quiet" aria-label={`${location.isActive ? "Deactivate" : "Activate"} ${location.name}`} onClick={() => setSwitching(location)}>{location.isActive ? "Deactivate" : "Activate"}</Button></div>}
              </Panel>
            ))}
          </div>
        )}
      </QueryView>
      {editing && <LocationFormDialog location={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
      {screenFor && <ScreenDialog location={screenFor} onClose={() => setScreenFor(null)} />}
      {switching && (
        <ConfirmDialog title={`${switching.isActive ? "Deactivate" : "Activate"} ${switching.name}?`} confirmLabel={switching.isActive ? "Deactivate location" : "Activate location"} isDanger={switching.isActive} isLoading={setStatus.isPending} onClose={() => setSwitching(null)} onConfirm={() => setStatus.mutate({ id: switching.id, isActive: !switching.isActive }, { onSuccess: () => setSwitching(null) })}>
          {switching.isActive ? "Nobody can book appointments or create invoices here. Past records stay available." : "Staff can book appointments here again."}
        </ConfirmDialog>
      )}
    </>
  );
}
