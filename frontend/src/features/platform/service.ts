import type { Tone } from "@/components/ui/badge";
import type { Plan } from "@/features/public/types";
import { getJson, patchJson, postJson, putJson } from "@/lib/api";
import type { Page } from "@/types/api";

export type ClinicStatus = "TRIAL" | "ACTIVE" | "SUSPENDED";
export type Subscription = { status: ClinicStatus; planKey: string | null; trialEndsAt: string | null; isReadOnly: boolean; plans: Plan[]; usage: { staff: number; locations: number }; canPayOnline: boolean; hasBilling: boolean };
export type Clinic = { id: string; name: string; slug: string; status: ClinicStatus; planKey: string | null; trialEndsAt: string | null; createdAt: string; _count: { users: number; locations: number; patients: number } };
export type FullPlan = { key: string; name: string; monthlyPrice: string; currency: string; maxStaff: number; maxLocations: number; stripePriceId: string | null; isActive: boolean };

export const CLINIC_LABELS: Record<ClinicStatus, string> = { TRIAL: "Free trial", ACTIVE: "Active", SUSPENDED: "Suspended" };
export const CLINIC_TONES: Record<ClinicStatus, Tone> = { TRIAL: "brand", ACTIVE: "good", SUSPENDED: "bad" };

export const fetchSubscription = () => getJson<Subscription>("/subscription");
export const startSubscription = (planKey: string) => postJson<{ url: string }>("/subscription/checkout", { planKey });
export const openBillingPage = () => postJson<{ url: string }>("/subscription/billing-page");
export const fetchClinics = (params: object, signal?: AbortSignal) => getJson<Page<Clinic>>("/platform/clinics", params, signal);
export const saveClinic = ({ id, ...input }: { id: string; status: string; planKey: string; trialEndsOn: string }) => patchJson(`/platform/clinics/${id}`, input);
export const fetchAllPlans = () => getJson<FullPlan[]>("/platform/plans");
export const savePlan = (input: object) => putJson("/platform/plans", input);
