import { useQuery } from "@tanstack/react-query";
import { KEYS } from "@/constants/query-keys";
import { fetchRooms, fetchVisitTypes } from "./service";

export const useVisitTypes = () => useQuery({ queryKey: [KEYS.visitTypes, "types"], queryFn: fetchVisitTypes });
export const useRooms = () => useQuery({ queryKey: [KEYS.visitTypes, "rooms"], queryFn: fetchRooms });

// Active visit types as select options, limited to one doctor when given.
export const useVisitTypeOptions = (doctorId?: string) =>
  (useVisitTypes().data ?? []).filter((type) => type.isActive && (!doctorId || !type.doctors.length || type.doctors.some((doctor) => doctor.id === doctorId))).map((type) => ({ value: type.id, label: type.name }));

export const useRoomOptions = (locationId?: string | null) =>
  (useRooms().data ?? []).filter((room) => room.isActive && (!locationId || room.locationId === locationId)).map((room) => ({ value: room.id, label: room.name }));
