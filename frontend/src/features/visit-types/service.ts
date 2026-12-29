import { getJson, postJson, putJson } from "@/lib/api";
import type { Named, Person } from "@/types/api";

export type VisitStep = { id: string; title: string; roleId: string; role: Named; dueMinutes: number; completesOn: "MANUAL" | "NOTE_SIGNED" };
export type VisitType = { id: string; name: string; minutes: number; needsRoom: boolean; needsAuthorization: boolean; isActive: boolean; doctors: Person[]; forms: Named[]; steps: VisitStep[] };
export type Room = { id: string; name: string; locationId: string; isActive: boolean; location: Named };
export type VisitTypeInput = Pick<VisitType, "name" | "needsRoom" | "needsAuthorization" | "isActive"> & { minutes: number; doctorIds: string[]; formIds: string[]; steps: { title: string; roleId: string; dueMinutes: number; completesOn: string }[] };
export type Openings = { minutes: number; openings: { startsAt: string; doctor: Person; location: Named & { timezone: string } }[] };

export const fetchVisitTypes = () => getJson<VisitType[]>("/visit-types");
export const fetchRooms = () => getJson<Room[]>("/rooms");
export const saveVisitType = ({ id, ...input }: VisitTypeInput & { id?: string }): Promise<{ id: string }> => (id ? putJson(`/visit-types/${id}`, input) : postJson("/visit-types", input));
export const saveRoom = async ({ id, ...input }: { id?: string; name: string; locationId: string; isActive: boolean }): Promise<void> => { await (id ? putJson(`/rooms/${id}`, input) : postJson("/rooms", input)); };
export const fetchOpenings = (params: object, signal?: AbortSignal) => getJson<Openings>("/appointments/next-openings", params, signal);
