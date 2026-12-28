import { getJson, patchJson, postJson, putJson } from "@/lib/api";
import type { Page, Person } from "@/types/api";
import type { NewStaffInput, StaffInput, StaffMember } from "./types";

export const fetchStaff = (params: object, signal?: AbortSignal) => getJson<Page<StaffMember>>("/users", params, signal);
export const fetchAssignees = () => getJson<Person[]>("/users/assignees");
export const createStaff = (input: NewStaffInput) => postJson<{ id: string; doctorId: string | null }>("/users", input);
export const updateStaff = ({ id, ...input }: StaffInput & { id: string }) => putJson(`/users/${id}`, input);
export const setStaffStatus = ({ id, status }: { id: string; status: "ACTIVE" | "INACTIVE" }) => patchJson(`/users/${id}/status`, { status });
