import * as Yup from "yup";
import { choice, newPassword, optionalPhone, optionalText, requiredEmail, requiredText } from "../../validators/fields.js";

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

// Display and sound choices of one person. The website keeps the same list in features/preferences/options.ts.
export const preferencesSchema = Yup.object({
  theme: choice(["light", "dark", "auto"], "Theme").required(), menu: choice(["start", "end", "top", "bottom"], "Menu position").required(), menuColor: choice(["deep", "brand", "light"], "Menu color").required(), header: choice(["top", "bottom"], "Header position").required(),
  accent: Yup.string().matches(/^#[0-9a-f]{6}$/i, "Choose a color").nullable().default(null), font: choice(["grotesk", "hyperlegible", "lexend", "plex", "system"], "Font").required(), size: choice(["small", "normal", "large", "huge"], "Text size").required(),
  motion: choice(["full", "calm"], "Movement").required(), sound: choice(["off", "chime", "drop", "wood", "bell"], "Sound").required(), volume: Yup.number().integer().min(10).max(100).required(),
});

export type PreferencesInput = Yup.InferType<typeof preferencesSchema>;
export type LoginInput = Yup.InferType<typeof loginSchema>;
export type ResetPasswordInput = Yup.InferType<typeof resetPasswordSchema>;
export type ChangePasswordInput = Yup.InferType<typeof changePasswordSchema>;
export type ProfileInput = Yup.InferType<typeof profileSchema>;
