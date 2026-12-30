import * as Yup from "yup";
import { isTimezone } from "../../common/time.js";
import { optionalEmail, optionalPhone, optionalText, requiredText } from "../../validators/fields.js";

const minutes = (label: string) => Yup.number().integer().min(0).max(1440).required(`${label} is required`);

export const hoursSchema = Yup.object({
  weekday: Yup.number().integer().min(0).max(6).required(),
  opensAt: minutes("Opening time"),
  closesAt: minutes("Closing time").moreThan(Yup.ref("opensAt"), "Closing time must be after opening time"),
});

export const locationSchema = Yup.object({
  name: requiredText("Name", 120),
  code: Yup.string().trim().uppercase().matches(/^[A-Z0-9-]{2,12}$/, "Use 2 to 12 letters, numbers or dashes").required("Code is required"),
  phone: optionalPhone,
  whatsapp: optionalPhone,
  email: optionalEmail,
  address: optionalText("Address", 255),
  city: optionalText("City", 80),
  timezone: Yup.string().required("Timezone is required").test("timezone", "Choose a valid timezone", (value) => isTimezone(value ?? "")),
  slotMinutes: Yup.number().integer().nullable().oneOf([10, 15, 20, 30, 45, 60, null], "Choose a listed length"),
  hours: Yup.array().of(hoursSchema).max(7).required()
    .test("unique-days", "Each day can be listed once", (rows) => new Set(rows?.map((row) => row.weekday)).size === (rows?.length ?? 0)),
});

export const locationStatusSchema = Yup.object({ isActive: Yup.boolean().required() });

export type LocationInput = Yup.InferType<typeof locationSchema>;
