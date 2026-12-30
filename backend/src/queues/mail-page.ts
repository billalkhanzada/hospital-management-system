import { env } from "../config/env.js";

// The clinic whose name, color and contact details an email carries. Without one it comes from Caremint.
export type MailBrand = { name: string; brandColor: string; logoStoredName?: string | null; phone?: string | null; address?: string | null; city?: string | null };
export type MailContent = { subject: string; lines: string[]; details?: [string, string][]; button?: { label: string; link: string }; steps?: string[]; note?: string; brand?: MailBrand };

const PRODUCT: MailBrand = { name: "Caremint", brandColor: "#12506b" };
const INK = "#1c2a33";
const SOFT = "#5b6b76";
const LINE = "#dfe5e9";
const FONT = "font-family:Arial,Helvetica,sans-serif";

const escape = (text: string): string => text.replace(/[&<>"']/g, (sign) => `&#${sign.charCodeAt(0)};`);
// Keeps line breaks and makes web addresses clickable.
const toHtml = (text: string): string => escape(text).replace(/https?:\/\/[^\s<]+/g, (link) => `<a href="${link}" style="color:${INK}">${link}</a>`).replace(/\n/g, "<br>");

// Chooses dark or white text so a button stays readable in every brand color.
const textOn = (hex: string): string => {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));
  return red * 0.299 + green * 0.587 + blue * 0.114 > 160 ? INK : "#ffffff";
};

const paragraph = (html: string, style = ""): string => `<p style="margin:0 0 16px;${FONT};font-size:16px;line-height:24px;color:${INK};${style}">${html}</p>`;

// Mail programs understand only simple tables and styles, so the page uses nothing else.
export const mailHtml = ({ subject, lines, details, button, steps, note, brand = PRODUCT }: MailContent, hasLogo: boolean): string => {
  const name = escape(brand.name);
  const contact = [brand.address, brand.city, brand.phone].filter(Boolean).join(", ");
  const rows = details?.map(([label, value]) => `<tr><td style="padding:12px 16px 12px 0;border-bottom:1px solid ${LINE};${FONT};font-size:14px;color:${SOFT};white-space:nowrap;vertical-align:top">${escape(label)}</td><td style="padding:12px 0;border-bottom:1px solid ${LINE};${FONT};font-size:16px;font-weight:bold;color:${INK};word-break:break-word">${escape(value)}</td></tr>`).join("");
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light"><title>${escape(subject)}</title></head>
<body style="margin:0;padding:0;background:#f3f6f8">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f6f8"><tr><td align="center" style="padding:32px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-top:4px solid ${brand.brandColor}">
<tr><td style="padding:28px 32px 0"><table role="presentation" cellpadding="0" cellspacing="0"><tr>${hasLogo ? `<td style="padding-right:12px"><img src="cid:logo" alt="" height="40" style="display:block;height:40px;width:auto;max-width:160px"></td>` : ""}<td style="${FONT};font-size:19px;font-weight:bold;color:${INK}">${name}</td></tr></table></td></tr>
<tr><td style="padding:28px 32px 16px">
${lines.map((line) => paragraph(toHtml(line))).join("\n")}
${rows ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 24px;border-top:1px solid ${LINE}">${rows}</table>` : ""}
${button ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 24px"><tr><td style="background:${brand.brandColor};border-radius:6px"><a href="${escape(button.link)}" style="display:inline-block;padding:13px 22px;${FONT};font-size:16px;font-weight:bold;color:${textOn(brand.brandColor)};text-decoration:none">${escape(button.label)}</a></td></tr></table>` : ""}
${steps?.length ? `<ol style="margin:0 0 20px;padding-left:20px;${FONT};font-size:15px;line-height:24px;color:${INK}">${steps.map((step) => `<li style="margin-bottom:6px">${escape(step)}</li>`).join("")}</ol>` : ""}
${note ? paragraph(toHtml(note), `font-size:14px;line-height:21px;color:${SOFT}`) : ""}
</td></tr>
<tr><td style="padding:18px 32px 24px;border-top:1px solid ${LINE};${FONT};font-size:13px;line-height:20px;color:${SOFT}">${name}${contact ? `<br>${escape(contact)}` : ""}</td></tr>
</table></td></tr></table></body></html>`;
};

// The same email for programs that show plain text only.
export const mailText = ({ lines, details, button, steps, note, brand = PRODUCT }: MailContent): string =>
  [...lines, details?.map(([label, value]) => `${label}: ${value}`).join("\n"), button && `${button.label}:\n${button.link}`, steps?.map((step, index) => `${index + 1}. ${step}`).join("\n"), note, brand.name].filter(Boolean).join("\n\n");

export const loginLink = (): string => `${env.WEB_ORIGIN}/login`;
