import type { PipeTransform } from "@nestjs/common";
import * as Yup from "yup";
import { invalid, type FieldErrors } from "../common/errors.js";

// Collects the first message for each invalid field.
const toFieldErrors = (error: Yup.ValidationError): FieldErrors => {
  const problems = error.inner.length ? error.inner : [error];
  return problems.reduce<FieldErrors>((fields, problem) => {
    const path = problem.path || "form";
    return path in fields ? fields : { ...fields, [path]: problem.message };
  }, {});
};

// Validates input with Yup and drops fields the schema does not know.
export const validateInput = async <T>(schema: Yup.Schema<T>, value: unknown): Promise<T> => {
  try {
    return await schema.validate(value ?? {}, { abortEarly: false, stripUnknown: true });
  } catch (error) {
    if (error instanceof Yup.ValidationError) throw invalid("Please check the highlighted fields.", toFieldErrors(error));
    throw error;
  }
};

// Creates a NestJS pipe for a body, query or parameter schema.
export const yupPipe = <T>(schema: Yup.Schema<T>): PipeTransform => ({
  transform: (value: unknown) => validateInput(schema, value),
});

const uuidPattern = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

// Checks that a route parameter is a record id.
export const idPipe: PipeTransform = {
  transform: (value: unknown) => {
    if (typeof value === "string" && uuidPattern.test(value)) return value;
    throw invalid("The record id is not valid.");
  },
};
