import { Catch, HttpException, Logger, type ArgumentsHost, type ExceptionFilter } from "@nestjs/common";
import type { Response } from "express";
import type { AuthedRequest } from "../common/auth-context.js";
import { Prisma } from "../generated/prisma/client.js";

type ErrorBody = { status: number; code: string; message: string; fields?: Record<string, string> };

const logger = new Logger("Api");

// Reads the details of an error created by NestJS or by common/errors.ts.
const fromHttpException = (error: HttpException): ErrorBody => {
  const status = error.getStatus();
  const body = error.getResponse();
  const detail = typeof body === "object" ? (body as Partial<ErrorBody>) : {};
  return { status, code: detail.code ?? "REQUEST_FAILED", message: detail.message ?? error.message, fields: detail.fields };
};

// Converts any thrown value into a safe message without internal details.
const toErrorBody = (error: unknown): ErrorBody => {
  if (error instanceof HttpException) return fromHttpException(error);
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
    return { status: 409, code: "CONFLICT", message: "A record with these details already exists." };
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
    return { status: 409, code: "CONFLICT", message: "Someone else changed this at the same moment. Please try again." };
  }
  const status = (error as { status?: number })?.status;
  if (status && status >= 400 && status < 500) {
    return { status, code: "REQUEST_FAILED", message: status === 413 ? "The upload is too large." : "The request could not be read." };
  }
  return { status: 500, code: "SERVER_ERROR", message: "Something went wrong on our side. Please try again." };
};

@Catch()
export class ErrorFilter implements ExceptionFilter {
  // Sends one consistent error shape for every failed request.
  catch(error: unknown, host: ArgumentsHost): void {
    const request = host.switchToHttp().getRequest<AuthedRequest>();
    const response = host.switchToHttp().getResponse<Response>();
    const { status, ...body } = toErrorBody(error);
    // Prisma messages can contain submitted values, so only the type and code are logged.
    if (status >= 500) {
      const { name, code, stack } = error as Error & { code?: string };
      const frames = stack?.split("\n").filter((line) => line.trim().startsWith("at ")).slice(0, 6).join("\n");
      logger.error(`${request.requestId} ${request.method} ${request.path} ${name} ${code ?? ""}\n${frames}`);
    }
    if (!response.headersSent) response.status(status).json({ ...body, requestId: request.requestId });
  }
}
