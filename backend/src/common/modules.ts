// Parts of the product a clinic group can switch off, with the API addresses they own.
export const MODULES = {
  scheduling: /^\/(appointments|visit-types|rooms)(\/|$)/,
  intake: /^\/(patient-forms|patients\/[^/]+\/forms|public\/forms?)(\/|$)/,
  portal: /^\/(portal|secure-messages|patients\/[^/]+\/(portal-code|messages))(\/|$)/,
  tasks: /^\/tasks(\/|$)/,
  records: /^\/(encounters|prescriptions|care-orders)(\/|$)/,
  billingCheck: /^\/billing-checks(\/|$)/,
  authorizations: /^\/authorizations(\/|$)/,
  reports: /^\/reports(\/|$)/,
  followUps: /^\/follow-ups(\/|$)/,
  invoices: /^\/(invoices|services|claims|transfers|estimates|patient-plans)(\/|$)/,
  finance: /^\/(expenses|payroll)(\/|$)/,
  labs: /^\/(lab-orders|lab-cases)(\/|$)/,
  stock: /^\/stock(\/|$)/,
} as const;

export type ModuleKey = keyof typeof MODULES;
export const MODULE_KEYS = Object.keys(MODULES) as ModuleKey[];

// Reads the stored list and ignores names this version does not know.
export const readModulesOff = (value: unknown): ModuleKey[] => (Array.isArray(value) ? MODULE_KEYS.filter((key) => value.includes(key)) : []);

// Finds a switched-off module that owns this address.
export const isModuleOff = (off: ModuleKey[], path: string): boolean => {
  const address = path.replace(/^\/api/, "");
  return off.some((key) => MODULES[key].test(address));
};
