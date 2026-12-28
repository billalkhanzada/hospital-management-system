import { Logger } from "@nestjs/common";
import { Queue, Worker } from "bullmq";
import { env } from "../config/env.js";
import { deliverMessage, deliverText, type DirectText } from "../modules/messages/messages.operations.js";
import { sendMail, type Mail } from "./mail.js";
import { runMaintenance } from "./reminders.js";

const QUEUE_NAME = "clinic-jobs";
const REMINDER_INTERVAL = 5 * 60_000;
const logger = new Logger("Jobs");

const connection = { url: env.REDIS_URL, maxRetriesPerRequest: null };
const queue = env.REDIS_URL ? new Queue(QUEUE_NAME, { connection }) : null;
queue?.on("error", (error) => logger.error(`Redis: ${error.message}`));

// Runs one job by name. Used by the BullMQ worker and by the in-process runner.
const runJob = async (name: string, data: unknown): Promise<void> => {
  if (name === "mail") await sendMail(data as Mail);
  if (name === "message") await deliverMessage(data as string);
  if (name === "text") await deliverText(data as DirectText);
  if (name === "reminders") await runMaintenance();
};

// Logs a failed job without its content.
const logFailure = (name: string) => (error: Error): void => logger.error(`${name} failed: ${error.message}`);

// Queues an email so the request does not wait for the mail server.
export const queueMail = async (mail: Mail): Promise<void> => {
  if (!queue) {
    setImmediate(() => void runJob("mail", mail).catch(logFailure("mail")));
    return;
  }
  await queue.add("mail", mail, { attempts: 5, backoff: { type: "exponential", delay: 5_000 }, removeOnComplete: true, removeOnFail: 100 });
};

// Queues a text that must not be stored, such as a sign-in code.
export const queueText = async (text: DirectText): Promise<void> => {
  if (!queue) {
    setImmediate(() => void runJob("text", text).catch(logFailure("text")));
    return;
  }
  await queue.add("text", text, { attempts: 3, backoff: { type: "exponential", delay: 3_000 }, removeOnComplete: true, removeOnFail: true });
};

// Queues a stored patient message.
export const queueMessage = async (id: string): Promise<void> => {
  if (!queue) {
    setImmediate(() => void runJob("message", id).catch(logFailure("message")));
    return;
  }
  await queue.add("message", id, { attempts: 5, backoff: { type: "exponential", delay: 5_000 }, removeOnComplete: true, removeOnFail: 100 });
};

// Starts background work: BullMQ with Redis, or a timer in development.
export const startJobs = async (): Promise<() => Promise<void>> => {
  if (!queue) {
    logger.warn("REDIS_URL is empty, so jobs run inside this process (development only)");
    const timer = setInterval(() => void runJob("reminders", null).catch(logFailure("reminders")), REMINDER_INTERVAL);
    return async () => clearInterval(timer);
  }
  const worker = new Worker(QUEUE_NAME, (job) => runJob(job.name, job.data), { connection, concurrency: 5 });
  worker.on("error", (error) => logger.error(`Worker: ${error.message}`));
  worker.on("failed", (job, error) => logFailure(job?.name ?? "job")(error));
  await queue.upsertJobScheduler("reminders", { every: REMINDER_INTERVAL }, { name: "reminders", opts: { removeOnComplete: true, removeOnFail: 20 } });
  return async () => {
    await worker.close();
    await queue.close();
  };
};
