// First part of every TanStack Query key. Mutations refresh data by these names.
export const KEYS = {
  me: "me", dashboard: "dashboard", locations: "locations", roles: "roles", users: "users", doctors: "doctors", patients: "patients", appointments: "appointments",
  encounters: "encounters", prescriptions: "prescriptions", forms: "forms", tasks: "tasks", invoices: "invoices", services: "services", reports: "reports",
  notifications: "notifications", settings: "settings", integrations: "integrations", audit: "audit",
  catalogs: "catalogs", labs: "labs", records: "records", labCases: "lab-cases", stock: "stock", followUps: "follow-ups", patientForms: "patient-forms", family: "family", patientPlans: "patient-plans",
  estimates: "estimates", policies: "policies", claims: "claims", credit: "credit", transfers: "transfers", expenses: "expenses", payroll: "payroll", apiKeys: "api-keys",
  subscription: "subscription", platform: "platform", ai: "ai", public: "public", portal: "portal",
  visitTypes: "visit-types", billingChecks: "billing-checks", authorizations: "authorizations", careOrders: "care-orders", secureMessages: "secure-messages", emergency: "emergency",
} as const;

export type QueryName = (typeof KEYS)[keyof typeof KEYS];
