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
  "forms.manage": "Edit forms, note templates and code lists",
  "ai.use": "Use the AI writing assistant",
  "followups.manage": "Manage the waiting list and patient messages",
  "tasks.view": "View tasks",
  "tasks.manage": "Create, assign and update tasks",
  "insurance.view": "View a patient's insurance",
  "insurance.update": "Edit a patient's insurance",
  "insurance.manage": "Edit the list of insurers",
  "coding.view": "View visit codes and the billing check",
  "coding.manage": "Edit visit codes, hold visits and export them for billing",
  "authorizations.manage": "Manage approvals from insurers",
  "records.restricted": "Open restricted patient records and mark records as restricted",
  "reports.view": "View activity reports",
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

// Clinical rights. A group admin does not have them, but may give them to staff.
export const CLINICAL_PERMISSIONS: PermissionKey[] = ["encounters.view", "encounters.create", "encounters.update", "encounters.sign", "patients.documents", "ai.use"];

// The role with every other right. It cannot be edited, so a clinic group never locks itself out.
export const ADMIN_ROLE = "Group admin";

export type DefaultRole = { name: string; description: string; permissions: PermissionKey[] };

export const DEFAULT_ROLES: DefaultRole[] = [
  { name: ADMIN_ROLE, description: "Users, locations, settings and reports. No clinical notes unless granted", permissions: except(...CLINICAL_PERMISSIONS) },
  {
    name: "Location manager",
    description: "Schedule, tasks and reports for assigned locations",
    permissions: except(...CLINICAL_PERMISSIONS, "locations.all", "locations.manage", "roles.manage", "settings.manage", "forms.manage", "audit.view", "records.restricted"),
  },
  {
    name: "Front desk",
    description: "Booking, check-in, contact and insurance details",
    permissions: [
      "patients.view", "patients.create", "patients.update", "appointments.view", "appointments.create", "appointments.update", "appointments.cancel", "doctors.view",
      "tasks.view", "tasks.manage", "locations.view", "followups.manage", "insurance.view", "insurance.update", "authorizations.manage",
    ],
  },
  {
    name: "Provider",
    description: "Sees patients, writes and signs notes, and orders tests",
    permissions: [
      "patients.view", "patients.update", "patients.documents", "appointments.view", "appointments.create", "appointments.update", "doctors.view", "encounters.view", "encounters.create",
      "encounters.update", "encounters.sign", "tasks.view", "tasks.manage", "locations.view", "ai.use", "followups.manage", "insurance.view", "authorizations.manage",
    ],
  },
  {
    name: "Clinical assistant",
    description: "Vitals, forms and assigned tasks. Cannot sign notes",
    permissions: ["patients.view", "patients.update", "patients.documents", "appointments.view", "appointments.update", "doctors.view", "encounters.view", "encounters.create", "encounters.update", "tasks.view", "tasks.manage", "locations.view", "insurance.view"],
  },
  {
    name: "Billing staff",
    description: "Visit codes, insurance and billing checks",
    permissions: ["patients.view", "appointments.view", "doctors.view", "reports.view", "tasks.view", "tasks.manage", "locations.view", "insurance.view", "insurance.update", "insurance.manage", "coding.view", "coding.manage", "authorizations.manage"],
  },
];
