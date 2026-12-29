import { api, getByLink, getJson, postByLink, postJson } from "@/lib/api";
import type { ClinicPage, Display, FeedbackPage, FormAnswers, LinkedAppointment, Plan, PublicForm, Slots } from "./types";

export const fetchClinicPage = (slug: string) => getJson<ClinicPage>(`/public/clinics/${encodeURIComponent(slug)}`);
export const logoUrl = (slug: string): string => `${process.env.NEXT_PUBLIC_API_URL}/public/clinics/${encodeURIComponent(slug)}/logo`;
export const fetchSlots = (slug: string, params: object, signal?: AbortSignal) => getJson<Slots>(`/public/clinics/${encodeURIComponent(slug)}/slots`, params, signal);
export const bookVisit = ({ slug, ...input }: { slug: string } & Record<string, unknown>) => postJson(`/public/clinics/${encodeURIComponent(slug)}/bookings`, input);

export const fetchLinkedAppointment = (token: string) => getByLink<LinkedAppointment>("/public/appointment", token);
export const cancelLinkedAppointment = (token: string) => postByLink("/public/appointment/cancel", token);
export const confirmLinkedAppointment = (token: string) => postByLink("/public/appointment/confirm", token);
export const askLinkedMove = ({ token, note }: { token: string; note: string }) => postByLink("/public/appointment/move", token, { note });
export const fetchLinkedForm = (token: string) => getByLink<PublicForm>("/public/form", token);
export const sendLinkedForm = ({ token, ...body }: { token: string } & FormAnswers) => postByLink("/public/form", token, body);
export const saveLinkedForm = ({ token, answers }: { token: string; answers: object }) => postByLink("/public/form/progress", token, { answers });
export const uploadToForm = async (url: string, key: string, file: File, token?: string): Promise<{ id: string }> => {
  const body = new FormData();
  body.append("key", key);
  body.append("file", file);
  return (await api.post<{ id: string }>(url, body, { timeout: 120_000, headers: token ? { "X-Link-Token": token } : undefined })).data;
};
export const fetchFeedback = (token: string) => getByLink<FeedbackPage>("/public/feedback", token);
export const sendFeedback = ({ token, ...body }: { token: string; rating: number; comment: string }) => postByLink("/public/feedback", token, body);
export const fetchDisplay = (key: string) => getByLink<Display>("/public/display", key);

export const fetchPlans = () => getJson<Plan[]>("/public/plans");
export const signUp = (input: { clinicName: string; firstName: string; lastName: string; email: string; timezone: string; currency: string }) => postJson("/public/signup", input);
