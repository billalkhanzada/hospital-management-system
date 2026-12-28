import * as Yup from "yup";
import { pageFields } from "../../common/pagination.js";
import { AccountStatus, Specialty } from "../../generated/prisma/enums.js";
import { choice, idList, money, optionalDate, optionalId, optionalPhone, optionalText, requiredEmail, requiredText } from "../../validators/fields.js";

export const userQuerySchema = Yup.object({
  ...pageFields,
  search: optionalText("Search", 80),
  status: choice(AccountStatus, "Status"),
  roleId: optionalId("Role"),
  locationId: optionalId("Location"),
});

export const doctorDetailsSchema = Yup.object({
  specialty: choice(Specialty, "Specialty").required("Specialty is required"),
  qualifications: optionalText("Qualifications", 255),
  licenseNumber: optionalText("License number", 60),
  consultationFee: money("Consultation fee"),
  bio: optionalText("About", 2000),
  acceptsOnline: Yup.boolean().default(true),
});

const accountFields = {
  firstName: requiredText("First name", 80),
  lastName: requiredText("Last name", 80),
  phone: optionalPhone,
  jobTitle: optionalText("Job title", 100),
  qualifications: optionalText("Qualifications", 255),
  joinedOn: optionalDate("Joining date"),
  roleIds: idList("Role").min(1, "Choose at least one role"),
  locationIds: idList("Location"),
};

export const createUserSchema = Yup.object({
  ...accountFields, email: requiredEmail, doctor: doctorDetailsSchema.nullable().default(null),
});

export const updateUserSchema = Yup.object(accountFields);
export const userStatusSchema = Yup.object({ status: choice(AccountStatus, "Status").required("Status is required") });

export type UserQuery = Yup.InferType<typeof userQuerySchema>;
export type CreateUserInput = Yup.InferType<typeof createUserSchema>;
export type UpdateUserInput = Yup.InferType<typeof updateUserSchema>;
export type DoctorDetailsInput = Yup.InferType<typeof doctorDetailsSchema>;
