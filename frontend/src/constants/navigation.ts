import { Bell, Building2, CalendarDays, ChartNoAxesColumn, ClipboardList, FlaskConical, Globe, LayoutDashboard, ListChecks, Package, PhoneCall, Pill, Receipt, Settings, Stethoscope, UserRound, UsersRound, type LucideIcon } from "lucide-react";
import type { CurrentUser } from "@/features/auth/types";
import type { ModuleKey, Permission } from "@/types/api";
import { canUse } from "@/utils/access";

type Rule = { permission?: Permission; anyOf?: Permission[]; module?: ModuleKey; platformOnly?: boolean };
export type NavItem = Rule & { label: string; href: string; icon: LucideIcon; children?: (Rule & { label: string; href: string })[] };

const NAVIGATION: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Appointments", href: "/appointments", icon: CalendarDays, permission: "appointments.view", children: [{ label: "Calendar", href: "/appointments" }, { label: "Visit types and rooms", href: "/appointments/visit-types", permission: "schedules.manage" }] },
  { label: "Follow-ups", href: "/follow-ups", icon: PhoneCall, permission: "followups.manage", module: "followUps" },
  { label: "Patients", href: "/patients", icon: UserRound, permission: "patients.view", children: [{ label: "All patients", href: "/patients" }, { label: "Intake forms", href: "/patients/forms", module: "intake" }, { label: "Portal messages", href: "/patients/messages", permission: "followups.manage", module: "portal" }] },
  { label: "Visits", href: "/encounters", icon: ClipboardList, permission: "encounters.view", children: [{ label: "All visits", href: "/encounters" }, { label: "Orders and referrals", href: "/encounters/orders" }] },
  { label: "Prescriptions", href: "/prescriptions", icon: Pill, permission: "prescriptions.view" },
  { label: "Lab", href: "/labs", icon: FlaskConical, permission: "labs.view", children: [{ label: "Lab orders", href: "/labs" }, { label: "Dental lab cases", href: "/labs/cases", permission: "encounters.view" }] },
  { label: "Tasks", href: "/tasks", icon: ListChecks, permission: "tasks.view" },
  {
    label: "Billing", href: "/billing", icon: Receipt, anyOf: ["billing.view", "coding.view", "authorizations.manage"],
    children: [{ label: "Invoices", href: "/billing", permission: "billing.view" }, { label: "Billing check", href: "/billing/checks", permission: "coding.view" }, { label: "Insurance approvals", href: "/billing/authorizations", permission: "authorizations.manage" }, { label: "Services", href: "/billing/services", permission: "billing.view" }, { label: "Insurance claims", href: "/billing/claims", permission: "billing.view" }, { label: "Wallet transfers", href: "/billing/transfers", permission: "billing.view" }, { label: "Expenses", href: "/billing/expenses", permission: "expenses.manage" }, { label: "Payroll", href: "/billing/payroll", permission: "payroll.manage" }],
  },
  { label: "Stock", href: "/stock", icon: Package, permission: "inventory.view" },
  { label: "Doctors", href: "/doctors", icon: Stethoscope, permission: "doctors.view" },
  { label: "Staff", href: "/staff", icon: UsersRound, permission: "users.view", children: [{ label: "People", href: "/staff" }, { label: "Roles", href: "/staff/roles", permission: "roles.manage" }] },
  { label: "Locations", href: "/locations", icon: Building2, permission: "locations.view" },
  { label: "Reports", href: "/reports", icon: ChartNoAxesColumn, permission: "reports.view", children: [{ label: "All reports", href: "/reports" }, { label: "Compare locations", href: "/reports/compare" }] },
  { label: "Notifications", href: "/notifications", icon: Bell },
  { label: "Clinic lists", href: "/lists", icon: ClipboardList, anyOf: ["encounters.update", "forms.manage", "inventory.manage", "insurance.manage", "services.manage", "coding.manage"] },
  {
    label: "Settings", href: "/settings", icon: Settings, permission: "settings.manage",
    children: [{ label: "Clinic", href: "/settings" }, { label: "Product parts", href: "/settings/modules" }, { label: "Specialty forms", href: "/settings/forms", permission: "forms.manage" }, { label: "Integrations", href: "/settings/integrations" }, { label: "Audit log", href: "/settings/audit", permission: "audit.view" }],
  },
  { label: "Subscription", href: "/subscription", icon: Receipt, permission: "settings.manage" },
  { label: "Platform", href: "/platform", icon: Globe, platformOnly: true },
];

// Keeps the pages this person may open. The API checks every request again.
export const navigationFor = (user: CurrentUser): NavItem[] => {
  const isAllowed = ({ permission, anyOf, module, platformOnly }: Rule): boolean => (!permission || canUse(user, permission)) && (!anyOf || anyOf.some((key) => canUse(user, key))) && (!module || !user.modulesOff.includes(module)) && (!platformOnly || user.isPlatformAdmin);
  return NAVIGATION.filter(isAllowed).map((item) => {
    const children = item.children?.filter(isAllowed);
    // Someone who may only open a sub-page starts there.
    return { ...item, href: children?.some((child) => child.href === item.href) === false ? (children[0]?.href ?? item.href) : item.href, children };
  });
};
