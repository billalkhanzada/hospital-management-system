import { getJson, postJson } from "@/lib/api";
import type { FormAnswers } from "@/features/public/types";
import type { PortalAppointment, PortalForm, PortalHealth, PortalHome, PortalInvoice } from "./types";

export const requestCode = (input: { clinic: string; contact: string }) => postJson("/portal/code", input);
export const signInWithCode = (input: { clinic: string; contact: string; code: string }) => postJson("/portal/login", input);
export const signOut = () => postJson("/portal/logout");
export const fetchPortalHome = () => getJson<PortalHome>("/portal/me");
export const fetchPortalAppointments = () => getJson<PortalAppointment[]>("/portal/appointments");
export const bookFromPortal = (input: object) => postJson<{ id: string }>("/portal/appointments", input);
export const cancelFromPortal = (id: string) => postJson(`/portal/appointments/${id}/cancel`);
export const fetchPortalHealth = () => getJson<PortalHealth>("/portal/health");
export const fetchPortalInvoices = () => getJson<PortalInvoice[]>("/portal/invoices");
export const startCardPayment = (id: string) => postJson<{ url: string }>(`/portal/invoices/${id}/checkout`);
export const reportTransfer = ({ id, ...input }: { id: string; amount: string; reference: string }) => postJson(`/portal/invoices/${id}/transfer`, input);
export const fetchPortalForms = () => getJson<PortalForm[]>("/portal/forms");
export const sendPortalForm = ({ id, ...input }: { id: string } & FormAnswers) => postJson(`/portal/forms/${id}`, input);
