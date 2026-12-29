import { downloadFile, getJson, postJson } from "@/lib/api";
import type { FormAnswers } from "@/features/public/types";
import type { SecureMessage } from "@/features/secure-messages/service";
import type { PortalAppointment, PortalDocument, PortalForm, PortalHome } from "./types";

export const requestCode = (input: { clinic: string; contact: string }) => postJson("/portal/code", input);
export const signInWithCode = (input: { clinic: string; contact: string; code: string }) => postJson("/portal/login", input);
export const signOut = () => postJson("/portal/logout");
export const fetchPortalHome = () => getJson<PortalHome>("/portal/me");
export const fetchPortalAppointments = () => getJson<PortalAppointment[]>("/portal/appointments");
export const bookFromPortal = (input: object) => postJson<{ id: string }>("/portal/appointments", input);
export const cancelFromPortal = (id: string) => postJson(`/portal/appointments/${id}/cancel`);
export const fetchPortalDocuments = () => getJson<PortalDocument[]>("/portal/documents");
export const downloadPortalDocument = (document: PortalDocument) => downloadFile(`/portal/documents/${document.id}`, document.fileName);
export const fetchPortalForms = () => getJson<PortalForm[]>("/portal/forms");
export const savePortalForm = ({ id, answers }: { id: string; answers: object }) => postJson(`/portal/forms/${id}/progress`, { answers });
export const fetchPortalMessages = () => getJson<SecureMessage[]>("/portal/messages");
export const writeToClinic = (input: { patientId: string; text: string }) => postJson("/portal/messages", input);
export const sendPortalForm = ({ id, ...input }: { id: string } & FormAnswers) => postJson(`/portal/forms/${id}`, input);
