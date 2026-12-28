import { getJson, patchJson, postJson } from "@/lib/api";
import type { CurrentUser } from "./types";

export const fetchCurrentUser = () => getJson<CurrentUser>("/auth/me");
export const login = (input: { email: string; password: string }) => postJson("/auth/login", input);
export const logout = () => postJson("/auth/logout");
export const requestReset = (input: { email: string }) => postJson("/auth/forgot-password", input);
export const resetPassword = (input: { token: string; password: string }) => postJson("/auth/reset-password", input);
export const updateProfile = (input: { firstName: string; lastName: string; phone: string }) => patchJson("/auth/profile", input);
export const changePassword = (input: { currentPassword: string; newPassword: string }) => postJson("/auth/change-password", input);
