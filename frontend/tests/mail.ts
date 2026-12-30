import fs from "node:fs";
import path from "node:path";
import { expect } from "@playwright/test";

const BOX = path.join(__dirname, "../../.local/mail");

const read = (address: string, pattern: RegExp, since: number): string | undefined => {
  if (!fs.existsSync(BOX)) return undefined;
  const files = fs.readdirSync(BOX).filter((name) => name.endsWith(".txt") && name.includes(address.toLowerCase()) && Number.parseInt(name, 10) >= since).sort().reverse();
  return files.map((name) => pattern.exec(fs.readFileSync(path.join(BOX, name), "utf8"))?.[1]).find(Boolean);
};

// Without SMTP the API writes emails to files. This waits for one and returns the part the pattern captures.
export const fromMail = async (address: string, pattern: RegExp, since: number): Promise<string> => {
  await expect.poll(() => read(address, pattern, since), { message: `email to ${address}`, timeout: 15_000 }).toBeTruthy();
  return read(address, pattern, since) ?? "";
};
