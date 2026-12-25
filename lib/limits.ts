/** Shared field limits. Forms use them in the browser; the server checks them again.
 *  Text is cut at these lengths when saved, so keep them well above what people have already written. */
export const LIMITS = {
  name: 40,
  email: 254,
  passwordMin: 6,
  passwordMax: 72,
  /** From this length a password no longer needs a special character: browsers often suggest long ones without. */
  passwordLong: 12,
  accessCode: 4,
  otpMin: 6,
  otpMax: 12,
  title: 200,
  why: 4_000,
  step: 1_000,
  steps: 40,
  goals: 100,
  habits: 200,
  treat: 300,
  reminders: 200,
  money: 2000,
  note: 1_000,
  category: 30,
  categories: 40,
  emails: 20,
  id: 40,
  timezone: 64,
  amount: 1_000_000_000_000,
  heroChars: 3_000_000,
  stateBytes: 1_500_000,
  jsonBytes: 8_000,
} as const;

/** Sign-in lasts this long; after that the code is asked for again. The browser and the server both check it. */
export const SESSION_MS = 15 * 60 * 1000;
export const sessionMsLeft = (lastSignInAt?: string) =>
  lastSignInAt ? Date.parse(lastSignInAt) + SESSION_MS - Date.now() : 0;

export const REQUEST_HEADER = "x-requested-with";
export const REQUEST_VALUE = "MustarPlan";
