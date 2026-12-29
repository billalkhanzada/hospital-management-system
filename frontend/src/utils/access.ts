import type { CurrentUser } from "@/features/auth/types";
import type { ModuleKey, Permission } from "@/types/api";

// Rights that have no use while their part of the product is switched off.
const OWNERS: [prefix: string, module: ModuleKey][] = [
  ["appointments.", "scheduling"], ["tasks.", "tasks"], ["encounters.", "records"], ["prescriptions.", "records"], ["coding.", "billingCheck"], ["authorizations.", "authorizations"],
  ["reports.", "reports"], ["billing.", "invoices"], ["services.", "invoices"], ["insurance.", "invoices"], ["expenses.", "finance"], ["payroll.", "finance"], ["labs.", "labs"], ["inventory.", "stock"],
];

// Hides what the person may not use. The API checks every request again.
export const canUse = ({ permissions, modulesOff }: Pick<CurrentUser, "permissions" | "modulesOff">, key: Permission): boolean =>
  permissions.includes(key) && !OWNERS.some(([prefix, module]) => key.startsWith(prefix) && modulesOff.includes(module));
