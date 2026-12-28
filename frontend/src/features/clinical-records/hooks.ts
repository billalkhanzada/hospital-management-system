import { KEYS } from "@/constants/query-keys";
import { addEntry } from "@/features/encounters/service";
import { useSave } from "@/hooks/use-save";

// Saves one clinical entry and reloads the visit.
export const useAddEntry = (success: string) => useSave({ save: addEntry, refresh: [KEYS.encounters, KEYS.prescriptions], success, showError: false });
