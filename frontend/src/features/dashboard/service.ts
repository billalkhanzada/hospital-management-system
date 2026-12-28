import type { Appointment } from "@/features/appointments/types";
import type { Report } from "@/features/reports/service";
import { getJson } from "@/lib/api";

export type Dashboard = {
  date: string; timezone: string; ownCalendar: boolean; patients: number | null; activeDoctors: number | null; visitsToday: number | null;
  appointments: { counts: { total: number; pending: number; completed: number; cancelled: number; noShow: number }; day: Appointment[]; upcoming: Appointment[] } | null;
  finance: { receivedToday: string; receivedMonth: string; outstanding: string; unpaidInvoices: number } | null;
  locations: Report | null;
};

export const fetchDashboard = (locationId: string | null) => getJson<Dashboard>("/dashboard", { locationId });
