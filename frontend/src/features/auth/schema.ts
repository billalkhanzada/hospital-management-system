import * as Yup from "yup";
import { chosen, email, newPassword, phone, required } from "@/utils/validation";

export const loginSchema = Yup.object({ email: email.required("Email is required"), password: chosen("Password") });
export const forgotSchema = Yup.object({ email: email.required("Email is required") });
const confirmation = (field: string) => Yup.string().oneOf([Yup.ref(field)], "Passwords do not match").required("Repeat the password");
export const resetSchema = Yup.object({ password: newPassword, confirm: confirmation("password") });
export const changePasswordSchema = Yup.object({ currentPassword: chosen("Current password"), newPassword, confirm: confirmation("newPassword") });
export const profileSchema = Yup.object({ firstName: required("First name", 80), lastName: required("Last name", 80), phone });
