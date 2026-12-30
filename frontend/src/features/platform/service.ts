import type { Tone } from "@/components/ui/badge";
import type { Plan } from "@/features/public/types";
import { api, getJson, patchJson, putJson } from "@/lib/api";
import type { Page } from "@/types/api";

export type ClinicStatus = "TRIAL" | "ACTIVE" | "SUSPENDED";
export type Subscription = { status: ClinicStatus; planKey: string | null; trialEndsAt: string | null; isReadOnly: boolean; plans: Plan[]; usage: { staff: number; locations: number } };
type Counts = { _count: { users: number; locations: number; patients: number } };
export type Clinic = Counts & { id: string; name: string; slug: string; city: string | null; brandColor: string; hasLogo: boolean; status: ClinicStatus; planKey: string | null; trialEndsAt: string | null; createdAt: string };
export type ClinicAdmin = { id: string; firstName: string; lastName: string; email: string; phone: string | null; lastLoginAt: string | null; mustChangePassword: boolean; firstPasswordUntil: string | null };
export type Branch = { id: string; name: string; city: string | null; address: string | null; phone: string | null; isActive: boolean };
export type ClinicDetail = Clinic & {
  licenseNumber: string | null; taxNumber: string | null; phone: string | null; whatsapp: string | null; email: string | null; website: string | null; address: string | null; timezone: string; currency: string; phoneCode: string;
  admin: ClinicAdmin | null; branches: Branch[];
};
export type FullPlan = { key: string; name: string; monthlyPrice: string; currency: string; maxStaff: number; maxLocations: number; isActive: boolean };
export type EmailCheck = { result: "EXISTS" | "UNSURE" | "MISSING"; message: string };

export const CLINIC_LABELS: Record<ClinicStatus, string> = { TRIAL: "Free trial", ACTIVE: "Active", SUSPENDED: "Suspended" };
export const CLINIC_TONES: Record<ClinicStatus, Tone> = { TRIAL: "brand", ACTIVE: "good", SUSPENDED: "bad" };

// The logo travels as a file, so the other fields go beside it as one text.
const toForm = (details: object, logo: File | null): FormData => {
  const body = new FormData();
  body.append("details", JSON.stringify(details));
  if (logo) body.append("logo", logo);
  return body;
};
const SLOW = { timeout: 60_000 };

export const fetchSubscription = () => getJson<Subscription>("/subscription");
export const fetchClinics = (params: object, signal?: AbortSignal) => getJson<Page<Clinic>>("/platform/clinics", params, signal);
export const fetchClinic = (id: string) => getJson<ClinicDetail>(`/platform/clinics/${id}`);
export const createClinic = async (details: object, logo: File | null) => (await api.post<{ id: string; isEmailSent: boolean }>("/platform/clinics", toForm(details, logo), SLOW)).data;
export const saveClinicDetails = async (id: string, details: object, logo: File | null): Promise<void> => { await api.put(`/platform/clinics/${id}`, toForm(details, logo), SLOW); };
export const saveClinicPlan = ({ id, ...input }: { id: string; status: string; planKey: string; trialEndsOn: string }) => patchJson(`/platform/clinics/${id}`, input);
export const sendWelcome = async ({ id, email }: { id: string; email: string }) => (await api.post<{ isEmailSent: boolean }>(`/platform/clinics/${id}/welcome`, { email }, SLOW)).data;
export const checkEmail = async (email: string, signal?: AbortSignal) => (await api.post<EmailCheck>("/platform/email-check", { email }, { ...SLOW, signal })).data;
export const fetchMailState = () => getJson<{ isOn: boolean; from: string }>("/platform/mail");
export const sendTestMail = async (): Promise<void> => { await api.post("/platform/mail/test", undefined, SLOW); };
export const fetchAllPlans = () => getJson<FullPlan[]>("/platform/plans");
export const savePlan = (input: object) => putJson("/platform/plans", input);
