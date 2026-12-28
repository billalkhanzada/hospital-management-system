import { getJson, postJson } from "@/lib/api";
import type { StockItem } from "@/features/catalogs/service";
import type { Named } from "@/types/api";

export type Lot = { id: string; locationId: string; lotNumber: string; expiresOn: string | null; quantity: number; unitCost: string; location: Named };
export type StockRow = StockItem & { batches: Lot[]; inStock: number; isLow: boolean; hasExpired: boolean; expiresSoon: boolean };
export type Movement = { id: string; type: string; quantity: number; note: string | null; createdAt: string };
export type StockUse = { id: string; quantity: number; note: string | null; createdAt: string; encounterId: string | null; batch: { lotNumber: string; expiresOn: string | null; item: { name: string; unit: string } } };

export const fetchStock = (params: object) => getJson<StockRow[]>("/stock", params);
export const receiveStock = (input: object) => postJson("/stock/receive", input);
export const fetchMovements = (lotId: string) => getJson<Movement[]>(`/stock/lots/${lotId}/movements`);
export const adjustLot = ({ id, ...input }: { id: string; quantity: number; note: string }) => postJson(`/stock/lots/${id}/adjust`, input);
export const recordStockUse = ({ encounterId, ...input }: { encounterId: string; batchId: string; quantity: string; note: string }) => postJson(`/encounters/${encounterId}/stock-use`, input);
export const fetchStockUse = (patientId: string) => getJson<StockUse[]>(`/patients/${patientId}/stock-use`);
