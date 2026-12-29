export type Page<T> = { items: T[]; total: number; page: number; pageSize: number };
export type Named = { id: string; name: string };
export type Person = { id: string; firstName: string; lastName: string };
export type PatientRef = Person & { patientNumber: string };
export type Specialty = "GENERAL" | "DENTAL" | "DERMATOLOGY" | "PHYSIOTHERAPY";

export type Permission =
  | "patients.view" | "patients.create" | "patients.update" | "patients.archive" | "patients.documents"
  | "appointments.view" | "appointments.create" | "appointments.update" | "appointments.cancel"
  | "doctors.view" | "doctors.manage" | "schedules.manage"
  | "encounters.view" | "encounters.create" | "encounters.update" | "encounters.sign" | "forms.manage"
  | "tasks.view" | "tasks.manage"
  | "reports.view" | "locations.view" | "locations.manage" | "locations.all"
  | "users.view" | "users.manage" | "roles.manage" | "settings.manage" | "audit.view"
  | "ai.use" | "followups.manage" | "insurance.view" | "insurance.update" | "insurance.manage"
  | "coding.view" | "coding.manage" | "authorizations.manage" | "records.restricted";

export type ModuleKey = "scheduling" | "intake" | "portal" | "tasks" | "records" | "billingCheck" | "authorizations" | "reports" | "followUps";
