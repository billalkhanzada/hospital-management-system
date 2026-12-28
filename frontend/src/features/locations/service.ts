import { getJson, patchJson, postJson, putJson } from "@/lib/api";
import type { Location, LocationInput } from "./types";

export const fetchLocations = () => getJson<Location[]>("/locations");
export const saveLocation = ({ id, ...input }: LocationInput & { id?: string }) => (id ? putJson<Location>(`/locations/${id}`, input) : postJson<Location>("/locations", input));
export const createScreenKey = (id: string) => postJson<{ key: string }>(`/locations/${id}/screen`);
export const setLocationStatus = ({ id, isActive }: { id: string; isActive: boolean }) => patchJson(`/locations/${id}/status`, { isActive });
