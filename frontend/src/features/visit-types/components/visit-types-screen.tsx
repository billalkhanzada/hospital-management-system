"use client";
import { useState } from "react";
import * as Yup from "yup";
import { FormDialog } from "@/components/forms/form-dialog";
import { CheckboxField, SelectField, TextField } from "@/components/forms/fields";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataTable, type Column } from "@/components/ui/data-table";
import { PageHeader, Panel } from "@/components/ui/panel";
import { EmptyState, QueryView } from "@/components/ui/states";
import { KEYS } from "@/constants/query-keys";
import { useActiveLocation } from "@/features/auth/hooks";
import { fullName } from "@/utils/format";
import { chosen, required } from "@/utils/validation";
import { useRooms, useVisitTypes } from "../hooks";
import { saveRoom, type Room, type VisitType } from "../service";
import { VisitTypeDialog } from "./visit-type-dialog";

const nameButton = "rounded text-start font-semibold text-brand hover:underline";
const State = ({ isActive }: { isActive: boolean }) => <Badge tone={isActive ? "good" : "neutral"}>{isActive ? "Active" : "Inactive"}</Badge>;

export function VisitTypesScreen() {
  const types = useVisitTypes();
  const rooms = useRooms();
  const [type, setType] = useState<VisitType | "new" | null>(null);
  const [room, setRoom] = useState<Room | "new" | null>(null);
  const typeColumns: Column<VisitType>[] = [
    { label: "Name", hideLabelOnMobile: true, render: (row) => <button type="button" className={nameButton} onClick={() => setType(row)}>{row.name}</button> }, { label: "Length", render: (row) => `${row.minutes} minutes` },
    { label: "Doctors", render: (row) => (row.doctors.length ? row.doctors.map((doctor) => `Dr. ${fullName(doctor)}`).join(", ") : "All doctors") }, { label: "Forms", render: (row) => row.forms.map((form) => form.name).join(", ") },
    { label: "Steps", render: (row) => String(row.steps.length) }, { label: "Status", render: (row) => <State isActive={row.isActive} /> },
  ];
  const roomColumns: Column<Room>[] = [
    { label: "Room", hideLabelOnMobile: true, render: (row) => <button type="button" className={nameButton} onClick={() => setRoom(row)}>{row.name}</button> }, { label: "Location", render: (row) => row.location.name }, { label: "Status", render: (row) => <State isActive={row.isActive} /> },
  ];
  return (
    <>
      <PageHeader title="Visit types and rooms" description="A visit type sets the length, room, doctors, forms and steps of a booking." />
      <Panel title="Visit types" flush actions={<Button size="sm" onClick={() => setType("new")}>New visit type</Button>}>
        <QueryView query={types} isEmpty={(rows) => !rows.length} empty={<EmptyState title="No visit types yet" />}>{(rows) => <DataTable caption="Visit types" rows={rows} columns={typeColumns} rowKey={(row) => row.id} />}</QueryView>
      </Panel>
      <Panel title="Rooms" flush className="mt-6" actions={<Button size="sm" variant="secondary" onClick={() => setRoom("new")}>New room</Button>}>
        <QueryView query={rooms} isEmpty={(rows) => !rows.length} empty={<EmptyState title="No rooms yet">Add rooms to stop two visits from using the same one.</EmptyState>}>{(rows) => <DataTable caption="Rooms" rows={rows} columns={roomColumns} rowKey={(row) => row.id} />}</QueryView>
      </Panel>
      {type && <VisitTypeDialog type={type === "new" ? undefined : type} onClose={() => setType(null)} />}
      {room && <RoomDialog room={room === "new" ? undefined : room} onClose={() => setRoom(null)} />}
    </>
  );
}

function RoomDialog({ room, onClose }: { room?: Room; onClose: () => void }) {
  const { locations, locationId } = useActiveLocation();
  return (
    <FormDialog
      title={room ? "Edit room" : "New room"} width="sm" initialValues={{ name: room?.name ?? "", locationId: room?.locationId ?? locationId ?? "", isActive: room?.isActive ?? true }} schema={Yup.object({ name: required("Name", 80), locationId: chosen("Location") })}
      save={(values) => saveRoom({ id: room?.id, ...values })} refresh={[KEYS.visitTypes]} success="Room saved" submitLabel="Save room" onClose={onClose}
    >
      {() => <><TextField name="name" label="Name" required /><SelectField name="locationId" label="Location" required disabled={Boolean(room)} placeholder="Choose a location" options={locations.map((item) => ({ value: item.id, label: item.name }))} /><CheckboxField name="isActive" label="Can be booked" /></>}
    </FormDialog>
  );
}
