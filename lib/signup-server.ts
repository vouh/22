// Server-only: prove an email before a new account is created.
import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { CODE_TTL_MIN } from "./email-templates";

export const SIGNUP_CODE_LEN = 6;
const VERIFY_MS = 15 * 60 * 1000;

export const newSignupCode = () => String(randomInt(0, 1_000_000)).padStart(SIGNUP_CODE_LEN, "0");
export const newSignupToken = () => randomBytes(32).toString("hex");
export const signupExpiry = () => new Date(Date.now() + CODE_TTL_MIN * 60_000).toISOString();
export const verifiedUntil = () => new Date(Date.now() + VERIFY_MS).toISOString();

const digest = (value: string) => createHash("sha256").update(value).digest("hex");
export const hashSignupCode = (email: string, code: string) => digest(`${email}:${code}`);
export const hashSignupToken = (email: string, token: string) => digest(`${email}:${token}`);

export function sameHash(left: string, right: string) {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}
