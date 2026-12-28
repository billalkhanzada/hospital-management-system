import { createHash, randomBytes } from "node:crypto";
import argon2 from "argon2";

export const sha256 = (value: string): string => createHash("sha256").update(value).digest("hex");

export const createToken = (): string => randomBytes(32).toString("base64url");

export const hashPassword = (password: string): Promise<string> => argon2.hash(password, { type: argon2.argon2id });

let dummyHash: Promise<string> | undefined;

// Checks a password. Unknown accounts take the same time as known ones.
export const verifyPassword = async (hash: string | null | undefined, password: string): Promise<boolean> => {
  dummyHash ??= hashPassword(createToken());
  const matches = await argon2.verify(hash ?? (await dummyHash), password);
  return Boolean(hash) && matches;
};
