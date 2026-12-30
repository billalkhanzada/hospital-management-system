import axios, { AxiosError } from "axios";
import { IS_OWNER_SITE } from "./site";

export type ApiError = { status: number; code: string; message: string; fields?: Record<string, string> };

export const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL, withCredentials: true, timeout: 20_000,
  // The API accepts writes only with this header. Other websites cannot send it.
  headers: { "X-Requested-With": IS_OWNER_SITE ? "owner-web" : "clinic-web" },
});

// Converts any failure into one shape with a readable message.
export const toApiError = (error: unknown): ApiError => {
  if (!(error instanceof AxiosError)) return { status: 0, code: "UNKNOWN", message: "Something went wrong. Please try again." };
  if (!error.response) return { status: 0, code: "NETWORK", message: "The clinic server cannot be reached. Check your connection and try again." };
  const body = error.response.data as Partial<ApiError> | undefined;
  return { status: error.response.status, code: body?.code ?? "UNKNOWN", message: body?.message ?? "Something went wrong. Please try again.", fields: body?.fields };
};

// Patient pages show their own sign-in, so they never go to the staff login.
const isPatientCall = (url: string): boolean => url.startsWith("/portal/") || url.startsWith("/public/");
const PUBLIC_CALLS = ["/auth/login", "/auth/me", "/auth/forgot-password", "/auth/reset-password"];

// Sends people to sign in again when their session ends.
api.interceptors.response.use(undefined, (error: unknown) => {
  const url = error instanceof AxiosError ? (error.config?.url ?? "") : "";
  if (toApiError(error).status === 401 && !PUBLIC_CALLS.includes(url) && !isPatientCall(url) && !window.location.pathname.startsWith("/login")) {
    const next = encodeURIComponent(window.location.pathname + window.location.search);
    // A full page load also clears every cached patient record.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign(`/login?expired=1&next=${next}`);
  }
  // The person must set up two-step sign-in or choose a password first. A reload shows that page.
  if (toApiError(error).code === "TWO_STEP_NEEDED" || toApiError(error).code === "NEW_PASSWORD_NEEDED") window.location.reload();
  return Promise.reject(error);
});

// Removes empty filters so they are not sent.
const cleanParams = (params?: object) => Object.fromEntries(Object.entries(params ?? {}).filter(([, value]) => value !== "" && value !== null && value !== undefined && value !== false));

export const getJson = async <T>(url: string, params?: object, signal?: AbortSignal): Promise<T> => (await api.get<T>(url, { params: cleanParams(params), signal })).data;
export const postJson = async <T = void>(url: string, body?: object): Promise<T> => (await api.post<T>(url, body)).data;
export const putJson = async <T = void>(url: string, body: object): Promise<T> => (await api.put<T>(url, body)).data;
export const patchJson = async <T = void>(url: string, body: object = {}): Promise<T> => (await api.patch<T>(url, body)).data;
// Private links send their token in a header, so it never appears in a web address.
export const getByLink = async <T>(url: string, token: string): Promise<T> => (await api.get<T>(url, { headers: { "X-Link-Token": token } })).data;
export const postByLink = async (url: string, token: string, body?: object): Promise<void> => { await api.post(url, body, { headers: { "X-Link-Token": token } }); };
export const deleteJson = async (url: string): Promise<void> => { await api.delete(url); };

// Downloads a protected file and saves it under the given name.
export const downloadFile = async (url: string, fileName: string, params?: object): Promise<void> => {
  const { data } = await api.get<Blob>(url, { params: cleanParams(params), responseType: "blob", timeout: 60_000 });
  const objectUrl = URL.createObjectURL(data);
  const link = Object.assign(document.createElement("a"), { href: objectUrl, download: fileName });
  link.click();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 10_000);
};
