import { Bell, Building2, CalendarDays, ChartNoAxesColumn, ClipboardList, FlaskConical, Globe, LayoutDashboard, ListChecks, Package, PhoneCall, Pill, Receipt, Settings, Stethoscope, UserRound, UsersRound, type LucideIcon } from "lucide-react";
import type { CurrentUser } from "@/features/auth/types";
import type { Permission } from "@/types/api";

type Rule = { permission?: Permission; anyOf?: Permission[]; platformOnly?: boolean };
export type NavItem = Rule & { label: string; href: string; icon: LucideIcon; children?: (Rule & { label: string; href: string })[] };

const NAVIGATION: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Appointments", href: "/appointments", icon: CalendarDays, permission: "appointments.view" },
  { label: "Follow-ups", href: "/follow-ups", icon: PhoneCall, permission: "followups.manage" },
  { label: "Patients", href: "/patients", icon: UserRound, permission: "patients.view" },
  { label: "Visits", href: "/encounters", icon: ClipboardList, permission: "encounters.view" },
  { label: "Prescriptions", href: "/prescriptions", icon: Pill, permission: "prescriptions.view" },
  { label: "Lab", href: "/labs", icon: FlaskConical, permission: "labs.view", children: [{ label: "Lab orders", href: "/labs" }, { label: "Dental lab cases", href: "/labs/cases", permission: "encounters.view" }] },
  { label: "Tasks", href: "/tasks", icon: ListChecks, permission: "tasks.view" },
  {
    label: "Billing", href: "/billing", icon: Receipt, permission: "billing.view",
    children: [{ label: "Invoices", href: "/billing" }, { label: "Services", href: "/billing/services" }, { label: "Insurance claims", href: "/billing/claims" }, { label: "Wallet transfers", href: "/billing/transfers" }, { label: "Expenses", href: "/billing/expenses", permission: "expenses.manage" }, { label: "Payroll", href: "/billing/payroll", permission: "payroll.manage" }],
  },
  { label: "Stock", href: "/stock", icon: Package, permission: "inventory.view" },
  { label: "Doctors", href: "/doctors", icon: Stethoscope, permission: "doctors.view" },
  { label: "Staff", href: "/staff", icon: UsersRound, permission: "users.view", children: [{ label: "People", href: "/staff" }, { label: "Roles", href: "/staff/roles", permission: "roles.manage" }] },
  { label: "Locations", href: "/locations", icon: Building2, permission: "locations.view" },
  { label: "Reports", href: "/reports", icon: ChartNoAxesColumn, permission: "reports.view" },
  { label: "Notifications", href: "/notifications", icon: Bell },
  { label: "Clinic lists", href: "/lists", icon: ClipboardList, anyOf: ["encounters.update", "forms.manage", "inventory.manage", "insurance.manage", "services.manage"] },
  {
    label: "Settings", href: "/settings", icon: Settings, permission: "settings.manage",
    children: [{ label: "Clinic", href: "/settings" }, { label: "Specialty forms", href: "/settings/forms", permission: "forms.manage" }, { label: "Integrations", href: "/settings/integrations" }, { label: "Audit log", href: "/settings/audit", permission: "audit.view" }],
  },
  { label: "Subscription", href: "/subscription", icon: Receipt, permission: "settings.manage" },
  { label: "Platform", href: "/platform", icon: Globe, platformOnly: true },
];

// Keeps the pages this person may open. The API checks every request again.
export const navigationFor = (user: CurrentUser): NavItem[] => {
  const isAllowed = ({ permission, anyOf, platformOnly }: Rule): boolean => (!permission || user.permissions.includes(permission)) && (!anyOf || anyOf.some((key) => user.permissions.includes(key))) && (!platformOnly || user.isPlatformAdmin);
  return NAVIGATION.filter(isAllowed).map((item) => ({ ...item, children: item.children?.filter(isAllowed) }));
};
