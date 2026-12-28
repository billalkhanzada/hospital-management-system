import { getJson, postJson, putJson } from "@/lib/api";
import type { Page } from "@/types/api";
import type { Appointment, AppointmentStatus, BookingInput } from "./types";

export const fetchAppointments = (params: object, signal?: AbortSignal) => getJson<Page<Appointment>>("/appointments", params, signal);
export const fetchAppointment = (id: string) => getJson<Appointment>(`/appointments/${id}`);
export const bookAppointment = (input: BookingInput) => postJson<{ id: string }>("/appointments", input);
export const updateAppointment = ({ id, ...input }: { id: string; type: string; reason: string }) => putJson(`/appointments/${id}`, input);
export const rescheduleAppointment = ({ id, ...input }: { id: string } & Pick<BookingInput, "doctorId" | "locationId" | "startsAt" | "duration">) => postJson(`/appointments/${id}/reschedule`, input);
export const setAppointmentStatus = ({ id, status }: { id: string; status: AppointmentStatus }) => postJson(`/appointments/${id}/status`, { status });
export const callPatient = (id: string) => postJson(`/appointments/${id}/call`);
export const cancelAppointment = ({ id, reason }: { id: string; reason: string }) => postJson(`/appointments/${id}/cancel`, { reason });
