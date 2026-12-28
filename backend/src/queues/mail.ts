import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import nodemailer from "nodemailer";
import { env } from "../config/env.js";

export type Mail = { to: string; subject: string; text: string };

const transport = env.SMTP_URL ? nodemailer.createTransport(env.SMTP_URL) : null;
const outbox = resolve("..", ".local", "mail");

// Sends an email, or saves it to .local/mail when SMTP is not set in development.
export const sendMail = async (mail: Mail): Promise<void> => {
  if (transport) {
    await transport.sendMail({ from: env.MAIL_FROM, ...mail });
    return;
  }
  await mkdir(outbox, { recursive: true });
  const name = `${Date.now()}-${mail.to.replace(/[^a-z0-9@.-]/gi, "_")}.txt`;
  await writeFile(join(outbox, name), `To: ${mail.to}\nSubject: ${mail.subject}\n\n${mail.text}\n`);
};
