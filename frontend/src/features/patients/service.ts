import { api, deleteJson, downloadFile, getJson, patchJson, postJson, putJson } from "@/lib/api";
import type { Page } from "@/types/api";
import type { AiSummary, Family, FilledForm, HistoryEntry, Patient, PatientDocument, PatientInput, PatientRow, SentForm } from "./types";

export const fetchPatients = (params: object, signal?: AbortSignal) => getJson<Page<PatientRow>>("/patients", params, signal);
export const fetchPatient = (id: string) => getJson<Patient>(`/patients/${id}`);
export const createPatient = (input: PatientInput) => postJson<{ id: string; patientNumber: string }>("/patients", input);
export const updatePatient = ({ id, ...input }: PatientInput & { id: string }) => putJson(`/patients/${id}`, input);
export const setArchived = ({ id, archived }: { id: string; archived: boolean }) => patchJson(`/patients/${id}/archive`, { archived });

export const fetchHistory = (id: string) => getJson<HistoryEntry[]>(`/patients/${id}/history`);
export const addHistory = ({ patientId, ...input }: { patientId: string; type: string; title: string; detail: string }) => postJson(`/patients/${patientId}/history`, input);
export const setHistoryStatus = ({ patientId, id, status }: { patientId: string; id: string; status: string }) => patchJson(`/patients/${patientId}/history/${id}`, { status });

export const fetchFamily = (id: string) => getJson<Family>(`/patients/${id}/family`);
export const linkRelative = ({ patientId, relativeId }: { patientId: string; relativeId: string }) => postJson(`/patients/${patientId}/family`, { relativeId });
export const unlinkRelative = ({ patientId, relativeId }: { patientId: string; relativeId: string }) => deleteJson(`/patients/${patientId}/family/${relativeId}`);
export const createPortalCode = (patientId: string) => postJson<{ code: string; hours: number }>(`/patients/${patientId}/portal-code`);
export const fetchSentForms = (id: string) => getJson<SentForm[]>(`/patients/${id}/forms`);
export const sendForm = ({ patientId, ...input }: { patientId: string; templateId: string; sendMessage: boolean }) => postJson<{ id: string; link: string; messageId: string | null }>(`/patients/${patientId}/forms`, input);
export const fetchFilledForm = (id: string) => getJson<FilledForm>(`/patient-forms/${id}`);
export const cancelForm = (id: string) => postJson(`/patient-forms/${id}/cancel`);
export const summarizePatient = (id: string) => postJson<AiSummary>(`/patients/${id}/ai-summary`);

// Loads a picture for the screen. It is never stored by the browser.
export const fetchPicture = async (patientId: string, id: string): Promise<Blob> => (await api.get<Blob>(`/patients/${patientId}/documents/${id}`, { responseType: "blob" })).data;

export type ImportReport = { ready: number; problems: { row: number; message: string }[] };
// Checks or imports a CSV file of patients.
export const importPatients = async ({ file, locationId, checkOnly }: { file: File; locationId: string; checkOnly: boolean }): Promise<ImportReport> => {
  const body = new FormData();
  body.append("file", file);
  body.append("locationId", locationId);
  body.append("checkOnly", String(checkOnly));
  return (await api.post<ImportReport>("/patient-files/import", body, { timeout: 120_000 })).data;
};
export const exportPatients = () => downloadFile("/patient-files/export", "patients.csv");

export const fetchDocuments = (id: string) => getJson<PatientDocument[]>(`/patients/${id}/documents`);
export const downloadDocument = (patientId: string, document: PatientDocument) => downloadFile(`/patients/${patientId}/documents/${document.id}`, document.fileName);
export const archiveDocument = ({ patientId, id }: { patientId: string; id: string }) => patchJson(`/patients/${patientId}/documents/${id}/archive`);

// Uploads one file. Large files get a longer time limit.
export const uploadDocument = async ({ patientId, file, ...details }: { patientId: string; file: File; category: string; bodyArea: string; takenOn: string }): Promise<void> => {
  const body = new FormData();
  body.append("file", file);
  for (const [name, value] of Object.entries(details)) if (value) body.append(name, value);
  await api.post(`/patients/${patientId}/documents`, body, { timeout: 120_000 });
};
