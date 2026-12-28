import { getJson, postJson, putJson } from "@/lib/api";
import type { Page } from "@/types/api";
import type { Encounter, EncounterRow, Revision } from "./types";

export const fetchEncounters = (params: object, signal?: AbortSignal) => getJson<Page<EncounterRow>>("/encounters", params, signal);
export const fetchEncounter = (id: string) => getJson<Encounter>(`/encounters/${id}`);
export const fetchRevisions = (id: string) => getJson<Revision[]>(`/encounters/${id}/revisions`);
export const startEncounter = (input: { chiefComplaint: string; appointmentId?: string; patientId?: string; doctorId?: string; locationId?: string }) => postJson<{ id: string }>("/encounters", input);
export const updateEncounter = ({ id, ...input }: { id: string; version: number; chiefComplaint: string; symptoms: string; notes: string; followUpOn: string }) => putJson<{ version: number }>(`/encounters/${id}`, input);
export const signEncounter = (id: string) => postJson(`/encounters/${id}/sign`);
// Adds a record such as vitals, a diagnosis or an addendum to a visit.
export const addEntry = ({ id, kind, body }: { id: string; kind: "vitals" | "diagnoses" | "treatment-plans" | "prescriptions" | "form-submissions" | "addenda"; body: object }) => postJson(`/encounters/${id}/${kind}`, body);
