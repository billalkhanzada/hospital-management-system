import * as Yup from "yup";
import { newPassword, optionalPhone, optionalText, requiredEmail, requiredText } from "../../validators/fields.js";

export const loginSchema = Yup.object({
  email: requiredEmail,
  password: Yup.string().max(128).required("Password is required"),
  code: optionalText("Code", 20),
});

export const twoFactorCodeSchema = Yup.object({ code: Yup.string().trim().matches(/^\d{6}$/, "Enter the 6 digits").required("Code is required") });
export const passwordSchema = Yup.object({ password: Yup.string().max(128).required("Password is required") });

export const forgotPasswordSchema = Yup.object({ email: requiredEmail });

export const resetPasswordSchema = Yup.object({
  token: Yup.string().max(100).required("The reset link is not valid"),
  password: newPassword,
});

export const changePasswordSchema = Yup.object({
  currentPassword: Yup.string().max(128).required("Current password is required"),
  newPassword,
});

export const profileSchema = Yup.object({
  firstName: requiredText("First name", 80),
  lastName: requiredText("Last name", 80),
  phone: optionalPhone,
});

export type LoginInput = Yup.InferType<typeof loginSchema>;
export type ResetPasswordInput = Yup.InferType<typeof resetPasswordSchema>;
export type ChangePasswordInput = Yup.InferType<typeof changePasswordSchema>;
export type ProfileInput = Yup.InferType<typeof profileSchema>;
