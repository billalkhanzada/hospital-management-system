export type OpeningHours = { weekday: number; opensAt: number; closesAt: number };
export type Location = { id: string; name: string; code: string; phone: string | null; whatsapp: string | null; email: string | null; address: string | null; city: string | null; timezone: string; slotMinutes: number | null; isActive: boolean; hours: OpeningHours[]; _count: { users: number } };
export type LocationInput = Omit<Location, "id" | "isActive" | "_count" | "slotMinutes"> & { slotMinutes: number | null };
