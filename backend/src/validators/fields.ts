import * as Yup from "yup";

const uuidPattern = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

// Turns an empty string into null so blank inputs clear a field.
const blankToNull = (value: unknown): unknown => (value === "" ? null : value);

const isRealDate = (value?: string | null): boolean => {
  if (!value) return true;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
};

export const requiredText = (label: string, max: number) =>
  Yup.string().trim().max(max, `${label} must be ${max} characters or fewer`).required(`${label} is required`);

export const optionalText = (label: string, max: number) =>
  Yup.string().trim().transform(blankToNull).max(max, `${label} must be ${max} characters or fewer`).nullable();

export const requiredId = (label: string) =>
  Yup.string().matches(uuidPattern, `${label} is not valid`).required(`${label} is required`);

export const optionalId = (label: string) =>
  Yup.string().transform(blankToNull).matches(uuidPattern, { message: `${label} is not valid`, excludeEmptyString: true }).nullable();

export const idList = (label: string) => Yup.array().of(requiredId(label)).max(100).required(`${label} is required`);

export const requiredPhone = Yup.string().trim()
  .matches(/^\+?[0-9 ()-]{7,20}$/, "Enter a valid phone number").required("Phone number is required");

export const optionalPhone = Yup.string().trim().transform(blankToNull)
  .matches(/^\+?[0-9 ()-]{7,20}$/, { message: "Enter a valid phone number", excludeEmptyString: true }).nullable();

export const requiredEmail = Yup.string().trim().lowercase()
  .email("Enter a valid email address").max(190).required("Email is required");

export const optionalEmail = Yup.string().trim().lowercase().transform(blankToNull)
  .email("Enter a valid email address").max(190).nullable();

export const requiredDate = (label: string) =>
  Yup.string().matches(/^\d{4}-\d{2}-\d{2}$/, `${label} must be a valid date`)
    .test("real-date", `${label} must be a valid date`, isRealDate).required(`${label} is required`);

export const optionalDate = (label: string) =>
  Yup.string().transform(blankToNull).matches(/^\d{4}-\d{2}-\d{2}$/, { message: `${label} must be a valid date`, excludeEmptyString: true })
    .test("real-date", `${label} must be a valid date`, isRealDate).nullable();

export const requiredInstant = (label: string) =>
  Yup.date().typeError(`${label} must be a valid date and time`).required(`${label} is required`);

// Money travels as text such as "1250.50" to avoid rounding errors.
export const money = (label: string) =>
  Yup.string().trim().matches(/^\d{1,9}(\.\d{1,2})?$/, `${label} must be an amount such as 1250.50`).required(`${label} is required`);

export const choice = <T extends string>(values: Record<string, T> | readonly T[], label: string) =>
  Yup.string<T>().oneOf(Object.values(values) as T[], `${label} is not an allowed value`);

export const newPassword = Yup.string()
  .min(10, "Use at least 10 characters").max(128, "Use 128 characters or fewer")
  .matches(/[a-zA-Z]/, "Include at least one letter").matches(/[0-9]/, "Include at least one number")
  .required("Password is required");

const blankNumber = (value: number, original: unknown): number | null => (original === "" || original === null ? null : value);

export const requiredNumber = (label: string, min: number, max: number) =>
  Yup.number().typeError(`${label} must be a number`).min(min, `${label} must be ${min} to ${max}`).max(max, `${label} must be ${min} to ${max}`).required(`${label} is required`);

export const optionalNumber = (label: string, min: number, max: number) =>
  Yup.number().transform(blankNumber).typeError(`${label} must be a number`).min(min, `${label} must be ${min} to ${max}`).max(max, `${label} must be ${min} to ${max}`).nullable();

export const optionalLink = (label: string) =>
  Yup.string().trim().transform(blankToNull).max(255).url(`${label} must be a full address starting with https://`).matches(/^https:/, { message: `${label} must start with https://`, excludeEmptyString: true }).nullable();

export const itemCode = Yup.string().trim().uppercase().matches(/^[A-Z0-9-]{2,20}$/, "Use 2 to 20 letters, numbers or dashes").required("Code is required");
