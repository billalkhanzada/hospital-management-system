import { useQuery } from "@tanstack/react-query";
import { KEYS } from "@/constants/query-keys";
import { fullName } from "@/utils/format";
import { fetchDoctors } from "./service";

// Loads active doctors as select options, limited to one location when given.
export const useDoctorOptions = (locationId?: string | null, enabled = true) => {
  const params = { activeOnly: true, pageSize: 100, locationId };
  const query = useQuery({ queryKey: [KEYS.doctors, "options", params], queryFn: () => fetchDoctors(params), enabled });
  return (query.data?.items ?? []).map((doctor) => ({ value: doctor.id, label: `Dr. ${fullName(doctor)}` }));
};
