import * as Yup from "yup";
import { Specialty } from "../../generated/prisma/enums.js";
import { choice, requiredText } from "../../validators/fields.js";

export const FIELD_TYPES = ["text", "textarea", "number", "select", "multiselect", "checkbox", "date", "scale", "teeth"] as const;

const isChoiceType = (type: unknown): boolean => type === "select" || type === "multiselect";

export const formFieldSchema = Yup.object({
  key: Yup.string().matches(/^[a-z][a-zA-Z0-9]{0,39}$/, "Field key is not valid").required(),
  label: requiredText("Label", 120),
  type: choice(FIELD_TYPES, "Field type").required("Field type is required"),
  required: Yup.boolean().default(false),
  options: Yup.array().of(requiredText("Option", 80)).max(40).default([])
    .test("has-options", "Add at least two options", (options, context) => !isChoiceType(context.parent.type) || (options?.length ?? 0) >= 2),
});

export const specialtyFormSchema = Yup.object({
  name: requiredText("Form name", 120),
  specialty: choice(Specialty, "Specialty").required("Specialty is required"),
  isActive: Yup.boolean().default(true),
  fields: Yup.array().of(formFieldSchema).min(1, "Add at least one field").max(60).required()
    .test("unique-keys", "Each field needs its own key", (fields) => new Set(fields?.map((field) => field.key)).size === (fields?.length ?? 0)),
});

export type FormField = Yup.InferType<typeof formFieldSchema>;
export type SpecialtyFormInput = Yup.InferType<typeof specialtyFormSchema>;

// Teeth use FDI numbers: quadrants 1-4 with teeth 1-8.
const TEETH = [1, 2, 3, 4].flatMap((quadrant) => Array.from({ length: 8 }, (_, index) => `${quadrant}${index + 1}`));

const listOf = (values: string[], label: string) => Yup.array().of(Yup.string().oneOf(values, `${label} has an unknown option`).required()).max(60);

// Builds the validator for one configured question.
const answerValidator = ({ type, label, options }: FormField): Yup.Schema => {
  const isBlank = (value: unknown): unknown => (value === "" ? undefined : value);
  if (type === "number") return Yup.number().transform((value: number, original: unknown) => (original === "" ? undefined : value)).typeError(`${label} must be a number`).min(-100_000).max(100_000);
  if (type === "scale") return Yup.number().transform((value: number, original: unknown) => (original === "" ? undefined : value)).integer().min(0, `${label} must be 0 to 10`).max(10, `${label} must be 0 to 10`);
  if (type === "checkbox") return Yup.boolean();
  if (type === "date") return Yup.string().transform(isBlank).matches(/^\d{4}-\d{2}-\d{2}$/, `${label} must be a date`);
  if (type === "select") return Yup.string().transform(isBlank).oneOf(options, `${label} has an unknown option`);
  if (type === "multiselect") return listOf(options, label);
  if (type === "teeth") return listOf(TEETH, label);
  return Yup.string().trim().max(type === "text" ? 255 : 5000, `${label} is too long`);
};

// Creates a Yup schema for answers from the stored form definition.
export const buildAnswersSchema = (fields: FormField[]): Yup.ObjectSchema<Record<string, unknown>> =>
  Yup.object(Object.fromEntries(fields.map((field) => {
    const validator = answerValidator(field);
    if (!field.required) return [field.key, validator];
    const required = validator.required(`${field.label} is required`);
    return [field.key, required instanceof Yup.ArraySchema ? required.min(1, `${field.label} is required`) : required];
  }))) as Yup.ObjectSchema<Record<string, unknown>>;
