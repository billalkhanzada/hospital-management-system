import * as Yup from "yup";

// Shared field rules for forms. The API checks everything again.
export const phone = Yup.string().trim().matches(/^\+?[0-9 ()-]{7,20}$/, { message: "Enter a valid phone number", excludeEmptyString: true });
export const email = Yup.string().trim().email("Enter a valid email address").max(190, "Email is too long");
export const required = (label: string, max: number) => Yup.string().trim().max(max, `${label} must be ${max} characters or fewer`).required(`${label} is required`);
export const optional = (label: string, max: number) => Yup.string().trim().max(max, `${label} must be ${max} characters or fewer`);
export const chosen = (label: string) => Yup.string().required(`${label} is required`);
// A number in a text field. Whole numbers only unless stated.
export const numberIn = (label: string, min: number, max: number, isWhole = true) => {
  const rule = Yup.number().transform((value: number, original: unknown) => (original === "" ? undefined : value)).typeError("Enter a number").min(min, `${label} must be ${min} to ${max}`).max(max, `${label} must be ${min} to ${max}`);
  return isWhole ? rule.integer("Enter a whole number") : rule;
};
export const newPassword = Yup.string().min(10, "Use at least 10 characters").max(128, "Use 128 characters or fewer").matches(/[a-zA-Z]/, "Include at least one letter").matches(/[0-9]/, "Include at least one number").required("Password is required");
