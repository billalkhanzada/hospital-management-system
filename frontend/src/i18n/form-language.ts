import { createContext } from "react";

// The languages a form can be offered in, by their own names.
export const FORM_LANGUAGES = {
  es: "Español", ur: "اردو", ar: "العربية", fr: "Français", pt: "Português", zh: "中文", vi: "Tiếng Việt", ko: "한국어", ru: "Русский", tl: "Tagalog", hi: "हिन्दी", ht: "Kreyòl ayisyen",
} as const;
export type FormLanguage = keyof typeof FORM_LANGUAGES;
export const LANGUAGE_NAMES: Record<FormLanguage, string> = { es: "Spanish", ur: "Urdu", ar: "Arabic", fr: "French", pt: "Portuguese", zh: "Chinese", vi: "Vietnamese", ko: "Korean", ru: "Russian", tl: "Tagalog", hi: "Hindi", ht: "Haitian Creole" };
export const isRightToLeft = (language: string): boolean => language === "ur" || language === "ar";
export type FormTranslation = { language: FormLanguage; isReviewed: boolean; texts: Record<string, string> };

// Translations of the form a patient is filling in. They come before the app's own dictionary.
export const FormTexts = createContext<Record<string, string> | null>(null);

export const REQUIRED_TEXT = "This field is required";
// Texts of the page around the questions, with a ready Spanish version.
export const FIXED_TEXTS: Record<string, string> = {
  "Send form": "Enviar formulario", "Sign and send": "Firmar y enviar", Choose: "Elegir", [REQUIRED_TEXT]: "Este campo es obligatorio", "Full name of the person signing": "Nombre completo de la persona que firma", Signature: "Firma",
  "Sign in the box": "Firme en el recuadro", "Sign with your finger or mouse": "Firme con el dedo o el ratón", Clear: "Borrar", "Take a photo or choose a file": "Tome una foto o elija un archivo", "Choose another file": "Elegir otro archivo", "PDF, PNG or JPG, up to 10 MB": "PDF, PNG o JPG, hasta 10 MB", Uploading: "Subiendo", "Added:": "Añadido:",
  "Some answers are filled in from before. Please check them and change what is different.": "Algunas respuestas ya están completas. Revíselas y cambie lo que sea diferente.", "The clinic asks you to correct:": "La clínica le pide corregir:",
  "Saved. You can close this page and finish later.": "Guardado. Puede cerrar esta página y terminar más tarde.", "Not saved yet. Check your connection.": "Aún no se ha guardado. Compruebe su conexión.",
};
