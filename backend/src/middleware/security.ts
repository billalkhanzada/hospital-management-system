import { randomUUID } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { rateLimit } from "express-rate-limit";
import type { AuthedRequest } from "../common/auth-context.js";
import { env } from "../config/env.js";

const SAFE_METHODS = ["GET", "HEAD", "OPTIONS"];

// Gives each request an id that links an error message to its log line.
export const requestId = (request: AuthedRequest, response: Response, next: NextFunction): void => {
  request.requestId = randomUUID();
  response.setHeader("X-Request-Id", request.requestId);
  response.setHeader("Cache-Control", "no-store");
  next();
};

// Each website names itself in a header and may write only from its own address.
const SITES: Record<string, string | undefined> = { "clinic-web": env.WEB_ORIGIN, "owner-web": env.OWNER_ORIGIN };

// Blocks cross-site writes: browsers cannot send this header from another origin.
export const csrfCheck = (request: Request, response: Response, next: NextFunction): void => {
  if (SAFE_METHODS.includes(request.method)) return next();
  // These routes ignore cookies and prove the sender with an API key.
  if (/^\/api\/interop\//.test(request.path)) return next();
  const origin = request.get("origin");
  const home = SITES[request.get("x-requested-with") ?? ""];
  const trusted = home !== undefined && (!origin || origin === home);
  if (trusted) return next();
  response.status(403).json({ code: "CSRF_REJECTED", message: "This request was blocked for your security." });
};

const tooMany = { code: "RATE_LIMITED", message: "Too many requests. Please wait a moment and try again." };

// Clinics where many people share one internet address can raise the limits, except the one for failed sign-ins.
const factor = env.RATE_LIMIT_FACTOR;

export const apiLimiter = rateLimit({ windowMs: 60_000, limit: 600 * factor, standardHeaders: "draft-8", legacyHeaders: false, message: tooMany });

// Failed sign-ins and reset requests are limited per address.
export const authLimiter = rateLimit({
  windowMs: 15 * 60_000, limit: 30, skipSuccessfulRequests: true, standardHeaders: "draft-8", legacyHeaders: false, message: tooMany,
});

export const resetLimiter = rateLimit({ windowMs: 15 * 60_000, limit: 10 * factor, standardHeaders: "draft-8", legacyHeaders: false, message: tooMany });

// Public forms such as bookings and sign-ups are limited per address. Saving a half-filled form needs a private link and saves often, so it does not count.
export const publicLimiter = rateLimit({
  windowMs: 60 * 60_000, limit: 60 * factor, skip: (request) => SAFE_METHODS.includes(request.method) || request.path === "/form/progress", standardHeaders: "draft-8", legacyHeaders: false, message: tooMany,
});
