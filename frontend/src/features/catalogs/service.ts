import { deleteJson, getJson, postJson, putJson } from "@/lib/api";
import type { FormField } from "@/features/specialty-forms/service";
import type { FormTranslation } from "@/i18n/form-language";
import type { Specialty } from "@/types/api";

type Listed = { id: string; isActive: boolean };
export type NoteTemplate = { id: string; name: string; specialty: Specialty | null; symptoms: string | null; notes: string };
export type Insurer = Listed & { name: string; phone: string | null; needsAuthorization: boolean };
export type ClinicalCode = Listed & { code: string; name: string };
export type FormTemplate = Listed & { kind: "INTAKE" | "CONSENT"; version: number; name: string; body: string | null; fields: FormField[]; translations: FormTranslation[] | null };

export type CatalogItems = {
  "note-templates": NoteTemplate; insurers: Insurer; "form-templates": FormTemplate; "diagnosis-codes": ClinicalCode; "procedure-codes": ClinicalCode;
};
export type CatalogKind = keyof CatalogItems;

export const fetchCatalog = <K extends CatalogKind>(kind: K) => getJson<CatalogItems[K][]>(`/catalogs/${kind}`);
export const saveCatalogItem = ({ kind, id, ...input }: { kind: CatalogKind; id?: string } & object): Promise<unknown> => (id ? putJson(`/catalogs/${kind}/${id}`, input) : postJson(`/catalogs/${kind}`, input));
export const saveTranslations = ({ id, translations }: { id: string; translations: FormTranslation[] }) => putJson(`/form-templates/${id}/translations`, { translations });
export const deleteCatalogItem = ({ kind, id }: { kind: CatalogKind; id: string }) => deleteJson(`/catalogs/${kind}/${id}`);
