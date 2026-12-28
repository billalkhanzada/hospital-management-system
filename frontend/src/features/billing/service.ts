import { getJson, postJson, putJson } from "@/lib/api";
import type { Page } from "@/types/api";
import type { Invoice, InvoiceInput, InvoiceRow, Service } from "./types";

export const fetchInvoices = (params: object, signal?: AbortSignal) => getJson<Page<InvoiceRow>>("/invoices", params, signal);
export const fetchInvoice = (id: string) => getJson<Invoice>(`/invoices/${id}`);
export const createInvoice = (input: InvoiceInput) => postJson<{ id: string; invoiceNumber: string }>("/invoices", input);
export const voidInvoice = ({ id, reason }: { id: string; reason: string }) => postJson(`/invoices/${id}/void`, { reason });
export const fetchServices = () => getJson<Service[]>("/services");
export const saveService = async ({ id, ...input }: Omit<Service, "id"> & { id?: string }): Promise<void> => { await (id ? putJson(`/services/${id}`, input) : postJson("/services", input)); };
