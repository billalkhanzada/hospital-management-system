// First part of every TanStack Query key. Mutations refresh data by these names.
export const KEYS = {
  me: "me", dashboard: "dashboard", locations: "locations", roles: "roles", users: "users", doctors: "doctors", patients: "patients", appointments: "appointments",
  encounters: "encounters", forms: "forms", tasks: "tasks", reports: "reports",
  notifications: "notifications", settings: "settings", integrations: "integrations", audit: "audit",
  catalogs: "catalogs", followUps: "follow-ups", patientForms: "patient-forms", family: "family", 
  policies: "policies", apiKeys: "api-keys",
  platform: "platform", ai: "ai", public: "public", portal: "portal",
  visitTypes: "visit-types", billingChecks: "billing-checks", authorizations: "authorizations", careOrders: "care-orders", secureMessages: "secure-messages", emergency: "emergency",
} as const;

export type QueryName = (typeof KEYS)[keyof typeof KEYS];
