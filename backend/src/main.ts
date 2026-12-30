import "reflect-metadata";
import { Logger } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import { AppModule } from "./app.module.js";
import { env } from "./config/env.js";
import { prisma } from "./database/prisma.js";
import { ErrorFilter } from "./filters/error.filter.js";
import { authGuard } from "./guards/auth.guard.js";
import { apiLimiter, authLimiter, csrfCheck, requestId, publicLimiter, resetLimiter } from "./middleware/security.js";
import { startJobs } from "./queues/queue.js";

// Adds headers, limits and checks that run before every route.
const addSecurity = (app: NestExpressApplication): void => {
  app.set("trust proxy", env.TRUST_PROXY);
  app.use(requestId);
  app.use(helmet());
  app.enableCors({ origin: [env.WEB_ORIGIN, env.OWNER_ORIGIN], credentials: true, methods: ["GET", "POST", "PUT", "PATCH", "DELETE"], exposedHeaders: ["X-Request-Id"] });
  app.use(apiLimiter);
  app.use(["/api/auth/login", "/api/portal/login"], authLimiter);
  app.use("/api/public", publicLimiter);
  app.use(["/api/auth/forgot-password", "/api/auth/reset-password", "/api/portal/code"], resetLimiter);
  app.use(csrfCheck);
  app.use(cookieParser());
};

// Publishes interactive API documentation outside production.
const addDocumentation = (app: NestExpressApplication): void => {
  const config = new DocumentBuilder().setTitle("Clinic Management API").setVersion("0.1").addCookieAuth("clinic_session").build();
  SwaggerModule.setup("api/docs", app, () => SwaggerModule.createDocument(app, config));
};

const start = async (): Promise<void> => {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: ["error", "warn", "log"] });
  app.useBodyParser("text", { type: ["text/plain", "application/hl7-v2"], limit: "1mb" });
  app.useBodyParser("json", { limit: "1mb" });
  app.setGlobalPrefix("api");
  addSecurity(app);
  app.useGlobalGuards(authGuard);
  app.useGlobalFilters(new ErrorFilter());
  if (!env.isProduction) addDocumentation(app);
  const stopJobs = await startJobs();
  await app.listen(env.PORT);
  new Logger("Start").log(`API is ready on port ${env.PORT}`);

  // Finishes running requests and jobs before the process exits.
  const stop = async (): Promise<void> => {
    await app.close();
    await stopJobs();
    await prisma.$disconnect();
    process.exit(0);
  };
  process.once("SIGTERM", () => void stop());
  process.once("SIGINT", () => void stop());
};

await start();
