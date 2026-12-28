import { useQuery } from "@tanstack/react-query";
import { KEYS } from "@/constants/query-keys";
import { fetchRecords, type RecordKind } from "./service";

// Loads one kind of clinical record for a patient.
export const useRecords = <K extends RecordKind>(patientId: string, kind: K) => useQuery({ queryKey: [KEYS.records, patientId, kind], queryFn: () => fetchRecords(patientId, kind) });
