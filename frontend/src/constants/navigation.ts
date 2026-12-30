import { Bell, Building2, CalendarDays, ChartNoAxesColumn, ClipboardList, FlaskConical, LayoutDashboard, ListChecks, Package, Paint, PhoneCall, Pill, Receipt, Settings, Stethoscope, UserRound, UsersRound, type AppIcon } from "@/components/ui/icons";
import type { CurrentUser } from "@/features/auth/types";
import type { ModuleKey, Permission } from "@/types/api";
import { canUse } from "@/utils/access";

type Rule = { permission?: Permission; anyOf?: Permission[]; module?: ModuleKey };
// Pages that belong together stand under one heading in the menu.
type Group = "" | "Front desk" | "Care" | "Money" | "Team" | "Setup";
export type NavItem = Rule & { label: string; href: string; icon: AppIcon; group: Group; children?: (Rule & { label: string; href: string })[] };

const NAVIGATION: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard, group: "" },
  { label: "Appointments", href: "/appointments", icon: CalendarDays, group: "Front desk", permission: "appointments.view", children: [{ label: "Calendar", href: "/appointments" }, { label: "Visit types and rooms", href: "/appointments/visit-types", permission: "schedules.manage" }] },
  { label: "Follow-ups", href: "/follow-ups", icon: PhoneCall, group: "Front desk", permission: "followups.manage", module: "followUps" },
  { label: "Patients", href: "/patients", icon: UserRound, group: "Front desk", permission: "patients.view", children: [{ label: "All patients", href: "/patients" }, { label: "Intake forms", href: "/patients/forms", module: "intake" }, { label: "Portal messages", href: "/patients/messages", permission: "followups.manage", module: "portal" }] },
  { label: "Visits", href: "/encounters", icon: ClipboardList, group: "Care", permission: "encounters.view", children: [{ label: "All visits", href: "/encounters" }, { label: "Orders and referrals", href: "/encounters/orders" }] },
  { label: "Prescriptions", href: "/prescriptions", icon: Pill, group: "Care", permission: "prescriptions.view" },
  { label: "Lab", href: "/labs", icon: FlaskConical, group: "Care", permission: "labs.view", children: [{ label: "Lab orders", href: "/labs" }, { label: "Dental lab cases", href: "/labs/cases", permission: "encounters.view" }] },
  { label: "Tasks", href: "/tasks", icon: ListChecks, group: "Care", permission: "tasks.view" },
  {
    label: "Billing", href: "/billing", icon: Receipt, group: "Money", anyOf: ["billing.view", "coding.view", "authorizations.manage"],
    children: [{ label: "Invoices", href: "/billing", permission: "billing.view" }, { label: "Billing check", href: "/billing/checks", permission: "coding.view" }, { label: "Insurance approvals", href: "/billing/authorizations", permission: "authorizations.manage" }, { label: "Services", href: "/billing/services", permission: "billing.view" }, { label: "Insurance claims", href: "/billing/claims", permission: "billing.view" }, { label: "Wallet transfers", href: "/billing/transfers", permission: "billing.view" }, { label: "Expenses", href: "/billing/expenses", permission: "expenses.manage" }, { label: "Payroll", href: "/billing/payroll", permission: "payroll.manage" }],
  },
  { label: "Stock", href: "/stock", icon: Package, group: "Money", permission: "inventory.view" },
  { label: "Reports", href: "/reports", icon: ChartNoAxesColumn, group: "Money", permission: "reports.view", children: [{ label: "All reports", href: "/reports" }, { label: "Compare locations", href: "/reports/compare" }] },
  { label: "Doctors", href: "/doctors", icon: Stethoscope, group: "Team", permission: "doctors.view" },
  { label: "Staff", href: "/staff", icon: UsersRound, group: "Team", permission: "users.view", children: [{ label: "People", href: "/staff" }, { label: "Roles", href: "/staff/roles", permission: "roles.manage" }] },
  { label: "Locations", href: "/locations", icon: Building2, group: "Team", permission: "locations.view" },
  { label: "Notifications", href: "/notifications", icon: Bell, group: "Setup" },
  { label: "Clinic lists", href: "/lists", icon: ClipboardList, group: "Setup", anyOf: ["encounters.update", "forms.manage", "inventory.manage", "insurance.manage", "services.manage", "coding.manage"] },
  {
    label: "Settings", href: "/settings", icon: Settings, group: "Setup", permission: "settings.manage",
    children: [{ label: "Clinic", href: "/settings" }, { label: "Product parts", href: "/settings/modules" }, { label: "Specialty forms", href: "/settings/forms", permission: "forms.manage" }, { label: "Integrations", href: "/settings/integrations" }, { label: "Audit log", href: "/settings/audit", permission: "audit.view" }],
  },
  { label: "Subscription", href: "/subscription", icon: Receipt, group: "Setup", permission: "settings.manage" },
  { label: "Display and sound", href: "/preferences", icon: Paint, group: "Setup" },
];

// Keeps the pages this person may open. The API checks every request again.
export const navigationFor = (user: CurrentUser): NavItem[] => {
  const isAllowed = ({ permission, anyOf, module }: Rule): boolean => (!permission || canUse(user, permission)) && (!anyOf || anyOf.some((key) => canUse(user, key))) && (!module || !user.modulesOff.includes(module));
  return NAVIGATION.filter(isAllowed).map((item) => {
    const children = item.children?.filter(isAllowed);
    // Someone who may only open a sub-page starts there.
    return { ...item, href: children?.some((child) => child.href === item.href) === false ? (children[0]?.href ?? item.href) : item.href, children };
  });
};
