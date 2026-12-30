import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import nodemailer from "nodemailer";
import { readStored } from "../common/files.js";
import { env } from "../config/env.js";
import { mailHtml, mailText, type MailContent } from "./mail-page.js";

export type Mail = MailContent & { to: string; senderName?: string | null; replyTo?: string | null };

const transport = env.SMTP_URL ? nodemailer.createTransport({ url: env.SMTP_URL, connectionTimeout: 15_000, greetingTimeout: 15_000, socketTimeout: 30_000 }) : null;
const outbox = resolve("..", ".local", "mail");
const productLogo = resolve("assets", "logo.png");

export const isMailOn = transport !== null;
export const senderAddress = env.MAIL_FROM.match(/<([^>]+)>/)?.[1] ?? env.MAIL_FROM;

// Keeps the sending address of the server and only changes the name people see.
const toSender = (name?: string | null) => (name ? { name: name.replace(/[\r\n"<>]/g, ""), address: senderAddress } : env.MAIL_FROM);

// Loads the clinic's logo, or the product's for emails without a clinic. A missing file never stops an email.
const loadLogo = async ({ brand }: Mail): Promise<Buffer | null> => {
  try {
    if (!brand) return await readFile(productLogo);
    return brand.logoStoredName ? await readStored(brand.logoStoredName) : null;
  } catch {
    return null;
  }
};

// Sends an email, or saves it to .local/mail when SMTP is not set in development.
export const sendMail = async (mail: Mail): Promise<void> => {
  const { to, subject, senderName, replyTo } = mail;
  const logo = await loadLogo(mail);
  const text = mailText(mail);
  const html = mailHtml(mail, Boolean(logo));
  if (transport) {
    await transport.sendMail({ from: toSender(senderName ?? mail.brand?.name), to, subject, replyTo: replyTo ?? undefined, text, html, attachments: logo ? [{ filename: "logo", content: logo, cid: "logo", contentDisposition: "inline", contentType: logo[0] === 0x89 ? "image/png" : "image/jpeg" }] : [] });
    return;
  }
  await mkdir(outbox, { recursive: true });
  const name = `${Date.now()}-${to.replace(/[^a-z0-9@.-]/gi, "_")}`;
  await writeFile(join(outbox, `${name}.txt`), `${senderName ? `From: ${senderName}\n` : ""}To: ${to}\nSubject: ${subject}\n\n${text}\n`);
  await writeFile(join(outbox, `${name}.html`), logo ? html.replace("cid:logo", `data:image/${logo[0] === 0x89 ? "png" : "jpeg"};base64,${logo.toString("base64")}`) : html);
};
