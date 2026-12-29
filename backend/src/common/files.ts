import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { env } from "../config/env.js";

const folder = resolve(env.UPLOAD_DIR);
const key = Buffer.from(env.ENCRYPTION_KEY, "hex");
// Marks a file that was encrypted by this app. Older files without it are still readable.
const MARK = Buffer.from("CLNC1");

// Writes a private file, encrypted on disk.
export const writeStored = async (name: string, content: Buffer): Promise<void> => {
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, nonce);
  const data = Buffer.concat([cipher.update(content), cipher.final()]);
  await mkdir(folder, { recursive: true });
  await writeFile(join(folder, name), Buffer.concat([MARK, nonce, cipher.getAuthTag(), data]), { flag: "wx", mode: 0o600 });
};

export const readStored = async (name: string): Promise<Buffer> => {
  const bytes = await readFile(join(folder, name));
  if (!bytes.subarray(0, MARK.length).equals(MARK)) return bytes;
  const [nonceEnd, tagEnd] = [MARK.length + 12, MARK.length + 28];
  const decipher = createDecipheriv("aes-256-gcm", key, bytes.subarray(MARK.length, nonceEnd));
  decipher.setAuthTag(bytes.subarray(nonceEnd, tagEnd));
  return Buffer.concat([decipher.update(bytes.subarray(tagEnd)), decipher.final()]);
};

export const removeStored = async (name: string): Promise<void> => { await unlink(join(folder, name)).catch(() => undefined); };
