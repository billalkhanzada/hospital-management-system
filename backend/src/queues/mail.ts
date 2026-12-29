import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import nodemailer from "nodemailer";
import { env } from "../config/env.js";

export type Mail = { to: string; subject: string; text: string; senderName?: string | null; replyTo?: string | null };

const transport = env.SMTP_URL ? nodemailer.createTransport(env.SMTP_URL) : null;
const outbox = resolve("..", ".local", "mail");

// Keeps the sending address of the server and only changes the name people see.
const toSender = (name?: string | null) => (name ? { name: name.replace(/[\r\n"<>]/g, ""), address: env.MAIL_FROM.match(/<([^>]+)>/)?.[1] ?? env.MAIL_FROM } : env.MAIL_FROM);

// Sends an email, or saves it to .local/mail when SMTP is not set in development.
export const sendMail = async ({ senderName, replyTo, ...mail }: Mail): Promise<void> => {
  if (transport) {
    await transport.sendMail({ from: toSender(senderName), replyTo: replyTo ?? undefined, ...mail });
    return;
  }
  await mkdir(outbox, { recursive: true });
  const name = `${Date.now()}-${mail.to.replace(/[^a-z0-9@.-]/gi, "_")}.txt`;
  await writeFile(join(outbox, name), `${senderName ? `From: ${senderName}\n` : ""}To: ${mail.to}\nSubject: ${mail.subject}\n\n${mail.text}\n`);
};
