import * as Yup from "yup";
import { pageFields } from "../../common/pagination.js";
import { choice, money, optionalDate, optionalId, optionalText, requiredDate, requiredId, requiredNumber, requiredText } from "../../validators/fields.js";
import { positiveMoney } from "../billing/billing.schemas.js";

export const EXPENSE_CATEGORIES = ["RENT", "UTILITIES", "SUPPLIES", "EQUIPMENT", "MARKETING", "MAINTENANCE", "TAXES", "OTHER"] as const;
const methods = ["CASH", "CARD", "BANK_TRANSFER", "WALLET"] as const;

export const installmentsSchema = Yup.object({ parts: Yup.array().of(Yup.object({ dueOn: requiredDate("Due date"), amount: positiveMoney })).min(2, "Add at least two installments").max(36).required() });
export const depositSchema = Yup.object({ kind: choice(["DEPOSIT", "RETURN"] as const, "Type").required("Type is required"), locationId: requiredId("Location"), amount: positiveMoney, method: choice(methods, "Method").required("Method is required"), note: optionalText("Note", 255), requestKey: requiredId("Request key") });
export const useCreditSchema = Yup.object({ amount: positiveMoney, requestKey: requiredId("Request key") });
export const expenseQuerySchema = Yup.object({ ...pageFields, from: optionalDate("From date"), to: optionalDate("To date"), locationId: optionalId("Location"), category: choice(EXPENSE_CATEGORIES, "Category") });
export const expenseSchema = Yup.object({ locationId: requiredId("Location"), category: choice(EXPENSE_CATEGORIES, "Category").required("Category is required"), description: requiredText("Description", 190), amount: positiveMoney, spentOn: requiredDate("Date") });
export const paySchema = Yup.object({ monthlySalary: money("Monthly salary"), commissionPercent: requiredNumber("Commission", 0, 100).default(0) });
export const monthSchema = Yup.object({ month: Yup.string().matches(/^\d{4}-(0[1-9]|1[0-2])$/, "Choose a month").required("Month is required") });
export const payrollLinesSchema = Yup.object({ lines: Yup.array().of(Yup.object({ userId: requiredId("Staff member"), adjustment: Yup.string().trim().matches(/^-?\d{1,9}(\.\d{1,2})?$/, "Enter an amount such as 500 or -500").required("Enter 0 if nothing changes") })).max(1000).required() });

export type ExpenseQuery = Yup.InferType<typeof expenseQuerySchema>;
export type ExpenseInput = Yup.InferType<typeof expenseSchema>;
export type DepositInput = Yup.InferType<typeof depositSchema>;
