import { deleteJson, getJson, postJson, putJson } from "@/lib/api";
import type { FormField } from "@/features/specialty-forms/service";
import type { FormTranslation } from "@/i18n/form-language";
import type { Specialty } from "@/types/api";

type Listed = { id: string; isActive: boolean };
export type Medicine = Listed & { name: string; ingredients: string; allergyGroup: string | null; form: string | null; strength: string | null; frequency: string | null };
export type Interaction = { id: string; first: string; second: string; severity: "MODERATE" | "SEVERE"; advice: string };
export type TemplateItem = { medicineId?: string | null; medicine: string; dosage: string; frequency: string; durationDays: number; instructions?: string | null };
export type PrescriptionTemplate = { id: string; name: string; notes: string | null; items: TemplateItem[] };
export type NoteTemplate = { id: string; name: string; specialty: Specialty | null; symptoms: string | null; notes: string };
export type LabTest = Listed & { code: string; name: string; unit: string | null; low: string | null; high: string | null };
export type Exercise = Listed & { name: string; instructions: string; videoUrl: string | null };
export type CarePlan = Listed & { kind: "PACKAGE" | "MEMBERSHIP"; name: string; price: string; sessions: number | null; discountPercent: string; validDays: number };
export type Insurer = Listed & { name: string; phone: string | null; needsAuthorization: boolean };
export type ClinicalCode = Listed & { code: string; name: string };
export type FormTemplate = Listed & { kind: "INTAKE" | "CONSENT"; version: number; name: string; body: string | null; fields: FormField[]; translations: FormTranslation[] | null };
export type StockItem = Listed & { sku: string; name: string; unit: string; reorderLevel: number };

export type CatalogItems = {
  medicines: Medicine; interactions: Interaction; "prescription-templates": PrescriptionTemplate; "note-templates": NoteTemplate; "lab-tests": LabTest;
  exercises: Exercise; "care-plans": CarePlan; insurers: Insurer; "form-templates": FormTemplate; "diagnosis-codes": ClinicalCode; "procedure-codes": ClinicalCode; "stock-items": StockItem;
};
export type CatalogKind = keyof CatalogItems;

export const fetchCatalog = <K extends CatalogKind>(kind: K) => getJson<CatalogItems[K][]>(`/catalogs/${kind}`);
export const saveCatalogItem = ({ kind, id, ...input }: { kind: CatalogKind; id?: string } & object): Promise<unknown> => (id ? putJson(`/catalogs/${kind}/${id}`, input) : postJson(`/catalogs/${kind}`, input));
export const saveTranslations = ({ id, translations }: { id: string; translations: FormTranslation[] }) => putJson(`/form-templates/${id}/translations`, { translations });
export const deleteCatalogItem = ({ kind, id }: { kind: CatalogKind; id: string }) => deleteJson(`/catalogs/${kind}/${id}`);
