import { api, downloadFile, getJson, patchJson, postJson, putJson } from "@/lib/api";
import type { Page } from "@/types/api";
import type { HistoryEntry, Patient, PatientDocument, PatientInput, PatientRow } from "./types";

export const fetchPatients = (params: object, signal?: AbortSignal) => getJson<Page<PatientRow>>("/patients", params, signal);
export const fetchPatient = (id: string) => getJson<Patient>(`/patients/${id}`);
export const createPatient = (input: PatientInput) => postJson<{ id: string; patientNumber: string }>("/patients", input);
export const updatePatient = ({ id, ...input }: PatientInput & { id: string }) => putJson(`/patients/${id}`, input);
export const setArchived = ({ id, archived }: { id: string; archived: boolean }) => patchJson(`/patients/${id}/archive`, { archived });

export const fetchHistory = (id: string) => getJson<HistoryEntry[]>(`/patients/${id}/history`);
export const addHistory = ({ patientId, ...input }: { patientId: string; type: string; title: string; detail: string }) => postJson(`/patients/${patientId}/history`, input);
export const setHistoryStatus = ({ patientId, id, status }: { patientId: string; id: string; status: string }) => patchJson(`/patients/${patientId}/history/${id}`, { status });

export const fetchDocuments = (id: string) => getJson<PatientDocument[]>(`/patients/${id}/documents`);
export const downloadDocument = (patientId: string, document: PatientDocument) => downloadFile(`/patients/${patientId}/documents/${document.id}`, document.fileName);
export const archiveDocument = ({ patientId, id }: { patientId: string; id: string }) => patchJson(`/patients/${patientId}/documents/${id}/archive`);

// Uploads one file. Large files get a longer time limit.
export const uploadDocument = async ({ patientId, file }: { patientId: string; file: File }): Promise<void> => {
  const body = new FormData();
  body.append("file", file);
  await api.post(`/patients/${patientId}/documents`, body, { timeout: 120_000 });
};
