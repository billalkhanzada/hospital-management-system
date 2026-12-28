import { Bell, Building2, CalendarDays, ChartNoAxesColumn, ClipboardList, LayoutDashboard, ListChecks, Pill, Receipt, Settings, Stethoscope, UserRound, UsersRound, type LucideIcon } from "lucide-react";
import type { Permission } from "@/types/api";

export type NavItem = { label: string; href: string; icon: LucideIcon; permission?: Permission; children?: { label: string; href: string; permission?: Permission }[] };

export const NAVIGATION: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Appointments", href: "/appointments", icon: CalendarDays, permission: "appointments.view" },
  { label: "Patients", href: "/patients", icon: UserRound, permission: "patients.view" },
  { label: "Visits", href: "/encounters", icon: ClipboardList, permission: "encounters.view" },
  { label: "Prescriptions", href: "/prescriptions", icon: Pill, permission: "prescriptions.view" },
  { label: "Tasks", href: "/tasks", icon: ListChecks, permission: "tasks.view" },
  { label: "Billing", href: "/billing", icon: Receipt, permission: "billing.view", children: [{ label: "Invoices", href: "/billing" }, { label: "Services", href: "/billing/services" }] },
  { label: "Doctors", href: "/doctors", icon: Stethoscope, permission: "doctors.view" },
  { label: "Staff", href: "/staff", icon: UsersRound, permission: "users.view", children: [{ label: "People", href: "/staff" }, { label: "Roles", href: "/staff/roles", permission: "roles.manage" }] },
  { label: "Locations", href: "/locations", icon: Building2, permission: "locations.view" },
  { label: "Reports", href: "/reports", icon: ChartNoAxesColumn, permission: "reports.view" },
  { label: "Notifications", href: "/notifications", icon: Bell },
  {
    label: "Settings", href: "/settings", icon: Settings, permission: "settings.manage",
    children: [{ label: "Clinic", href: "/settings" }, { label: "Specialty forms", href: "/settings/forms", permission: "forms.manage" }, { label: "Integrations", href: "/settings/integrations" }, { label: "Audit log", href: "/settings/audit", permission: "audit.view" }],
  },
];
