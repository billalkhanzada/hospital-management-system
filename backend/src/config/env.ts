import "dotenv/config";
import * as Yup from "yup";

const envSchema = Yup.object({
  NODE_ENV: Yup.string().oneOf(["development", "production", "test"]).default("development"),
  PORT: Yup.number().integer().default(4100),
  WEB_ORIGIN: Yup.string().required(),
  DATABASE_URL: Yup.string().required(),
  REDIS_URL: Yup.string().default(""),
  SESSION_IDLE_MINUTES: Yup.number().min(5).default(30),
  SESSION_MAX_HOURS: Yup.number().min(1).default(12),
  UPLOAD_DIR: Yup.string().default("uploads"),
  UPLOAD_MAX_MB: Yup.number().min(1).max(50).default(10),
  SMTP_URL: Yup.string().default(""),
  MAIL_FROM: Yup.string().default("Clinic <no-reply@example.com>"),
  ENCRYPTION_KEY: Yup.string().matches(/^[0-9a-f]{64}$/i, "ENCRYPTION_KEY must be 64 hexadecimal characters").required(),
  PUBLIC_API_URL: Yup.string().default(""),
  SIGNUP_ON: Yup.boolean().default(false),
  PLATFORM_STRIPE_SECRET_KEY: Yup.string().default(""),
  PLATFORM_STRIPE_WEBHOOK_SECRET: Yup.string().default(""),
  TWILIO_API_URL: Yup.string().default("https://api.twilio.com"),
  STRIPE_API_URL: Yup.string().default("https://api.stripe.com"),
  OPENROUTER_API_KEY: Yup.string().default(""),
  // Only free models are accepted, so the assistant can never create a bill.
  OPENROUTER_MODEL: Yup.string().default("openrouter/free").matches(/^(openrouter\/free|\S+:free)$/, "OPENROUTER_MODEL must be openrouter/free or end with :free"),
  OPENROUTER_API_URL: Yup.string().default("https://openrouter.ai/api/v1"),
  AI_ALLOW_REAL_PATIENTS: Yup.boolean().default(false),
  TRUST_PROXY: Yup.number().integer().min(0).default(0),
});

// Reads and checks environment values once, so a bad setup fails at startup.
const loadEnv = () => {
  const values = envSchema.validateSync(process.env, { abortEarly: false, stripUnknown: true });
  const isProduction = values.NODE_ENV === "production";
  if (isProduction && !values.REDIS_URL) throw new Error("REDIS_URL is required in production");
  if (isProduction && !values.SMTP_URL) throw new Error("SMTP_URL is required in production");
  return { ...values, isProduction, PUBLIC_API_URL: values.PUBLIC_API_URL || `${values.WEB_ORIGIN}/api` };
};

export const env = loadEnv();
