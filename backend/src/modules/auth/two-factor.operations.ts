import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import QRCode from "qrcode";
import type { AuthContext } from "../../common/auth-context.js";
import { writeAudit } from "../../common/audit.js";
import { sha256, verifyPassword } from "../../common/crypto.js";
import { conflict, invalid } from "../../common/errors.js";
import { decrypt, encrypt } from "../../common/secrets.js";
import { inTransaction, prisma } from "../../database/prisma.js";
import { Prisma } from "../../generated/prisma/client.js";

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const STEP_SECONDS = 30;

// Writes bytes in base32, the format authenticator apps read.
const toBase32 = (bytes: Buffer): string => {
  const bits = [...bytes].map((byte) => byte.toString(2).padStart(8, "0")).join("");
  return (bits.match(/.{1,5}/g) ?? []).map((part) => ALPHABET[Number.parseInt(part.padEnd(5, "0"), 2)]).join("");
};
const fromBase32 = (text: string): Buffer => {
  const bits = [...text].map((character) => ALPHABET.indexOf(character).toString(2).padStart(5, "0")).join("");
  return Buffer.from((bits.match(/.{8}/g) ?? []).map((part) => Number.parseInt(part, 2)));
};

// Calculates the 6-digit code for one 30-second step (RFC 6238).
export const totpAt = (secret: string, step: number): string => {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const digest = createHmac("sha1", fromBase32(secret)).update(counter).digest();
  const offset = (digest.at(-1) as number) & 15;
  return String((digest.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(6, "0");
};

// Finds the step a code belongs to, allowing one step of clock difference.
const findStep = (secret: string, code: string): number | null => {
  const now = Math.floor(Date.now() / 1000 / STEP_SECONDS);
  return [now, now - 1, now + 1].find((step) => timingSafeEqual(Buffer.from(totpAt(secret, step)), Buffer.from(code))) ?? null;
};

type Holder = { id: string; totpSecret: string | null; recoveryCodes: Prisma.JsonValue };

// Accepts an app code once, or uses up one recovery code.
export const useSecondFactor = async (user: Holder, input: string): Promise<boolean> => {
  const code = input.replace(/[\s-]/g, "").toLowerCase();
  if (/^\d{6}$/.test(code)) {
    const step = user.totpSecret ? findStep(decrypt(user.totpSecret), code) : null;
    if (step === null) return false;
    return Boolean((await prisma.user.updateMany({ where: { id: user.id, OR: [{ totpLastStep: null }, { totpLastStep: { lt: step } }] }, data: { totpLastStep: step } })).count);
  }
  return inTransaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM users WHERE id = ${user.id} FOR UPDATE`;
    const { recoveryCodes } = await tx.user.findUniqueOrThrow({ where: { id: user.id }, select: { recoveryCodes: true } });
    const codes = (recoveryCodes ?? []) as string[];
    if (!codes.includes(sha256(code))) return false;
    await tx.user.update({ where: { id: user.id }, data: { recoveryCodes: codes.filter((item) => item !== sha256(code)) } });
    return true;
  });
};

// Prepares a secret. It protects the account only after the first correct code.
export const startTwoFactor = async (auth: AuthContext) => {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: auth.userId }, select: { email: true, totpEnabledAt: true } });
  if (user.totpEnabledAt) throw conflict("Two-step sign-in is already on.");
  const secret = toBase32(randomBytes(20));
  await prisma.user.update({ where: { id: auth.userId }, data: { totpSecret: encrypt(secret), totpLastStep: null } });
  const address = `otpauth://totp/${encodeURIComponent(`Tendwell:${user.email}`)}?secret=${secret}&issuer=Tendwell`;
  return { secret, image: await QRCode.toDataURL(address, { margin: 1, width: 220 }) };
};

export const enableTwoFactor = async (auth: AuthContext, code: string): Promise<{ recoveryCodes: string[] }> => {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: auth.userId }, select: { id: true, totpSecret: true, totpEnabledAt: true, recoveryCodes: true } });
  if (user.totpEnabledAt || !user.totpSecret) throw conflict("Start the setup again.");
  if (!/^\d{6}$/.test(code) || !(await useSecondFactor(user, code))) throw invalid("Please check the highlighted fields.", { code: "The code is not correct" });
  const recoveryCodes = Array.from({ length: 8 }, () => randomBytes(5).toString("hex"));
  await inTransaction(async (tx) => {
    await tx.user.update({ where: { id: auth.userId }, data: { totpEnabledAt: new Date(), recoveryCodes: recoveryCodes.map(sha256) } });
    await tx.session.deleteMany({ where: { userId: auth.userId, id: { not: auth.sessionId } } });
    await writeAudit(tx, auth, "auth.two_factor_on", "User", auth.userId);
  });
  return { recoveryCodes: recoveryCodes.map((item) => `${item.slice(0, 5)}-${item.slice(5)}`) };
};

export const disableTwoFactor = async (auth: AuthContext, password: string): Promise<void> => {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: auth.userId }, select: { passwordHash: true, organization: { select: { staffNeedTwoStep: true } } } });
  if (user.organization.staffNeedTwoStep) throw conflict("Your clinic asks everyone to keep two-step sign-in on.");
  if (!(await verifyPassword(user.passwordHash, password))) throw invalid("Please check the highlighted fields.", { password: "Password is incorrect" });
  await prisma.user.update({ where: { id: auth.userId }, data: { totpSecret: null, totpEnabledAt: null, totpLastStep: null, recoveryCodes: Prisma.DbNull } });
  await writeAudit(prisma, auth, "auth.two_factor_off", "User", auth.userId);
};
