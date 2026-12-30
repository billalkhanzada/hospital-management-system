import { createHash, randomBytes, randomInt } from "node:crypto";
import argon2 from "argon2";

export const sha256 = (value: string): string => createHash("sha256").update(value).digest("hex");

export const createToken = (): string => randomBytes(32).toString("base64url");

// Letters and numbers that are hard to mix up when somebody types them.
const LETTERS = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ";
const DIGITS = "23456789";

// Creates a first password such as "kTmp-7Rwq-x4Ha-Vn9c".
export const createPassword = (): string => {
  const pick = (from: string): string => from[randomInt(from.length)] as string;
  const letters = Array.from({ length: 16 }, () => pick(LETTERS + DIGITS));
  // One fixed place for each kind, so the password always passes the rules.
  letters[0] = pick(LETTERS);
  letters[5] = pick(DIGITS);
  return letters.join("").replace(/(.{4})(?=.)/g, "$1-");
};

export const hashPassword = (password: string): Promise<string> => argon2.hash(password, { type: argon2.argon2id });

let dummyHash: Promise<string> | undefined;

// Checks a password. Unknown accounts take the same time as known ones.
export const verifyPassword = async (hash: string | null | undefined, password: string): Promise<boolean> => {
  dummyHash ??= hashPassword(createToken());
  const matches = await argon2.verify(hash ?? (await dummyHash), password);
  return Boolean(hash) && matches;
};
