// First part of every TanStack Query key. Mutations refresh data by these names.
export const KEYS = {
  me: "me", dashboard: "dashboard", locations: "locations", roles: "roles", users: "users", doctors: "doctors", patients: "patients", appointments: "appointments",
  encounters: "encounters", prescriptions: "prescriptions", forms: "forms", tasks: "tasks", invoices: "invoices", services: "services", reports: "reports",
  notifications: "notifications", settings: "settings", integrations: "integrations", audit: "audit",
} as const;

export type QueryName = (typeof KEYS)[keyof typeof KEYS];
