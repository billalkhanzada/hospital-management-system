export const PERMISSIONS = {
  "patients.view": "View patient profiles",
  "patients.create": "Register patients",
  "patients.update": "Edit patient details",
  "patients.archive": "Archive and restore patients",
  "patients.documents": "View and upload patient documents",
  "appointments.view": "View the appointment calendar",
  "appointments.create": "Book appointments",
  "appointments.update": "Reschedule, check in and complete appointments",
  "appointments.cancel": "Cancel appointments",
  "doctors.view": "View doctors and availability",
  "doctors.manage": "Edit doctor profiles",
  "schedules.manage": "Edit doctor schedules and time off",
  "encounters.view": "View visits and medical history",
  "encounters.create": "Start patient visits",
  "encounters.update": "Record clinical information",
  "encounters.sign": "Sign and lock clinical records",
  "prescriptions.view": "View prescriptions",
  "prescriptions.create": "Write and cancel prescriptions",
  "forms.manage": "Edit specialty forms",
  "labs.view": "View lab orders and results",
  "labs.manage": "Order lab tests and enter results",
  "ai.use": "Use the AI writing assistant",
  "followups.manage": "Manage the waiting list, recalls and patient messages",
  "tasks.view": "View tasks",
  "tasks.manage": "Create, assign and update tasks",
  "billing.view": "View invoices and payments",
  "billing.create": "Create invoices",
  "billing.update": "Record payments and void invoices",
  "billing.discount": "Give invoice discounts",
  "billing.refund": "Record refunds",
  "services.manage": "Edit the service price list",
  "insurance.manage": "Manage insurers and claims",
  "coding.view": "View visit codes and the billing check",
  "coding.manage": "Edit visit codes, hold visits and export them for billing",
  "authorizations.manage": "Manage approvals from insurers",
  "records.restricted": "Open restricted patient records and mark records as restricted",
  "inventory.view": "View stock",
  "inventory.manage": "Receive and correct stock",
  "expenses.manage": "Record clinic expenses",
  "payroll.manage": "Edit salaries and run payroll",
  "reports.view": "View activity reports",
  "reports.financial": "View revenue and payment reports",
  "locations.view": "View clinic locations",
  "locations.manage": "Create and edit locations",
  "locations.all": "Access data from every location",
  "users.view": "View staff accounts",
  "users.manage": "Create and edit staff accounts",
  "roles.manage": "Edit roles and permissions",
  "settings.manage": "Edit clinic settings and integrations",
  "audit.view": "View the audit log",
} as const;

export type PermissionKey = keyof typeof PERMISSIONS;

export const ALL_PERMISSIONS = Object.keys(PERMISSIONS) as PermissionKey[];

const except = (...hidden: PermissionKey[]): PermissionKey[] => ALL_PERMISSIONS.filter((key) => !hidden.includes(key));

// Clinical writing rights. An owner may give these to staff without holding them.
export const CLINICAL_PERMISSIONS: PermissionKey[] = ["encounters.create", "encounters.update", "encounters.sign", "prescriptions.create", "labs.manage", "ai.use"];

export type DefaultRole = { name: string; description: string; permissions: PermissionKey[] };

export const DEFAULT_ROLES: DefaultRole[] = [
  { name: "Super Admin", description: "Full access to the organization", permissions: ALL_PERMISSIONS },
  {
    name: "Clinic Owner",
    description: "Runs the clinic group. Reads clinical records but does not write them",
    permissions: except("encounters.create", "encounters.update", "encounters.sign", "prescriptions.create", "labs.manage", "ai.use"),
  },
  {
    name: "Clinic Manager",
    description: "Runs day-to-day work at assigned locations",
    permissions: except(
      "locations.all", "roles.manage", "settings.manage", "encounters.view", "encounters.create", "encounters.update",
      "encounters.sign", "prescriptions.view", "prescriptions.create", "forms.manage", "locations.manage", "audit.view", "labs.view", "labs.manage", "ai.use", "records.restricted",
    ),
  },
  {
    name: "Receptionist",
    description: "Front desk: patients, bookings and check-in",
    permissions: [
      "patients.view", "patients.create", "patients.update", "appointments.view", "appointments.create",
      "appointments.update", "appointments.cancel", "doctors.view", "tasks.view", "tasks.manage", "billing.view",
      "billing.create", "billing.update", "locations.view", "followups.manage", "inventory.view", "authorizations.manage",
    ],
  },
  {
    name: "Doctor",
    description: "Sees patients and signs clinical records",
    permissions: [
      "patients.view", "patients.update", "patients.documents", "appointments.view", "appointments.create",
      "appointments.update", "doctors.view", "encounters.view", "encounters.create", "encounters.update",
      "encounters.sign", "prescriptions.view", "prescriptions.create", "tasks.view", "tasks.manage", "locations.view",
      "labs.view", "labs.manage", "ai.use", "inventory.view", "followups.manage", "authorizations.manage",
    ],
  },
  {
    name: "Nurse / Clinical Assistant",
    description: "Prepares visits and records vitals",
    permissions: [
      "patients.view", "patients.update", "patients.documents", "appointments.view", "appointments.update",
      "doctors.view", "encounters.view", "encounters.create", "encounters.update", "prescriptions.view", "tasks.view",
      "tasks.manage", "locations.view", "labs.view", "labs.manage", "inventory.view", "inventory.manage",
    ],
  },
  {
    name: "Billing Staff",
    description: "Invoices, payments and financial reports",
    permissions: [
      "patients.view", "appointments.view", "doctors.view", "billing.view", "billing.create", "billing.update",
      "billing.discount", "billing.refund", "services.manage", "reports.view", "reports.financial", "tasks.view",
      "tasks.manage", "locations.view", "insurance.manage", "expenses.manage", "inventory.view",
      "coding.view", "coding.manage", "authorizations.manage",
    ],
  },
];
