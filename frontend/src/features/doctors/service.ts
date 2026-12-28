import { deleteJson, getJson, postJson, putJson } from "@/lib/api";
import type { Page } from "@/types/api";
import type { Availability, Doctor, DoctorInput, DoctorProfile, Shift } from "./types";

export const fetchDoctors = (params: object, signal?: AbortSignal) => getJson<Page<Doctor>>("/doctors", params, signal);
export const fetchDoctor = (id: string) => getJson<DoctorProfile>(`/doctors/${id}`);
export const updateDoctor = ({ id, ...input }: DoctorInput & { id: string }) => putJson(`/doctors/${id}`, input);
export const saveSchedule = ({ id, shifts }: { id: string; shifts: Shift[] }) => putJson(`/doctors/${id}/schedule`, { shifts });
export const addTimeOff = ({ id, ...input }: { id: string; startsOn: string; endsOn: string; reason: string }) => postJson(`/doctors/${id}/time-off`, input);
export const removeTimeOff = ({ id, timeOffId }: { id: string; timeOffId: string }) => deleteJson(`/doctors/${id}/time-off/${timeOffId}`);
export const fetchAvailability = (id: string, params: object, signal?: AbortSignal) => getJson<Availability>(`/doctors/${id}/availability`, params, signal);
