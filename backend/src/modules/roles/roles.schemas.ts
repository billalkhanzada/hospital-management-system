import * as Yup from "yup";
import { ALL_PERMISSIONS } from "../../common/permissions.js";
import { optionalText, requiredText } from "../../validators/fields.js";

export const roleSchema = Yup.object({
  name: requiredText("Role name", 80),
  description: optionalText("Description", 255),
  permissions: Yup.array().of(Yup.string().oneOf(ALL_PERMISSIONS).required()).min(1, "Choose at least one permission").required(),
});

export type RoleInput = Yup.InferType<typeof roleSchema>;
