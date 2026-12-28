import { HttpException } from "@nestjs/common";

export type FieldErrors = Record<string, string>;

// Creates an HTTP error with the response shape used by the whole API.
export const appError = (status: number, code: string, message: string, fields?: FieldErrors): HttpException =>
  new HttpException({ code, message, fields }, status);

export const notFound = (what: string): HttpException => appError(404, "NOT_FOUND", `${what} was not found.`);

export const forbidden = (message = "You do not have permission to do this."): HttpException =>
  appError(403, "FORBIDDEN", message);

export const unauthorized = (message = "Please sign in to continue."): HttpException =>
  appError(401, "UNAUTHORIZED", message);

export const conflict = (message: string, fields?: FieldErrors): HttpException =>
  appError(409, "CONFLICT", message, fields);

export const invalid = (message: string, fields?: FieldErrors): HttpException =>
  appError(422, "VALIDATION_FAILED", message, fields);
