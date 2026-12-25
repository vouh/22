// Server-only: branded HTML for emails sent through Resend.
// Email clients ignore <style> and web fonts, so everything is inline and table-based.
import { alertLabel, leadText } from "./model";
import { SITE_NAME } from "./plans";
import { escapeHtml } from "./resend";
import { SITE_URL as SITE } from "./site";

/** Keep in sync with Supabase → Auth → Providers → Email → "Email OTP Expiration". */
export const CODE_TTL_MIN = 10;

/** Mustar Plan brand colours. `navy` is also the background of public/brand/mustar-email.png. */
const C = { navy: "#001242", blue: "#0072d7", teal: "#08a8c2", purple: "#6d28d9", page: "#eeeffa", card: "#ffffff", line: "#dfe1f2", soft: "#f5f3ff", text: "#4b5478", faint: "#646c8c" };
const SANS = "-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const LINK = `color:${C.purple};text-decoration:none;font-weight:600`;

const heading = (text: string) => `<h1 style="margin:0 0 12px;font-family:${SANS};font-size:26px;line-height:1.25;font-weight:800;letter-spacing:-.02em;color:${C.navy}">${text}</h1>`;
const lead = (text: string) => `<p style="margin:0 0 24px;font-family:${SANS};font-size:15px;line-height:1.6;color:${C.text}">${text}</p>`;
const note = (text: string) => `<p style="margin:0;font-family:${SANS};font-size:13px;line-height:1.6;color:${C.faint}">${text}</p>`;
const codeBox = (code: string) => `<div style="margin:0 0 24px;padding:18px 8px;border-radius:14px;background:${C.soft};border:1px solid #d6c8fa;text-align:center">
        <span style="font-family:${SANS};font-size:32px;font-weight:800;letter-spacing:5px;white-space:nowrap;color:${C.navy};padding-left:5px">${escapeHtml(code)}</span>
      </div>`;

/** Shared frame: navy header with the logo, brand stripe, white card with content, footer. */
function layout({ preheader, eyebrow, body }: { preheader: string; eyebrow: string; body: string }) {
  const stripe = [C.blue, C.teal, C.purple].map((c) => `<td width="33.33%" height="4" bgcolor="${c}" style="height:4px;font-size:0;line-height:0;background:${c}">&nbsp;</td>`).join("");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light only"></head>
<body style="margin:0;padding:0;background:${C.page}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeHtml(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${C.page}" style="background:${C.page}">
<tr><td align="center" style="padding:32px 16px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px">
    <tr><td align="center" bgcolor="${C.navy}" style="background:${C.navy};border-radius:20px 20px 0 0;padding:28px 20px 24px">
      <a href="${SITE}" style="text-decoration:none;color:#ffffff"><img src="${SITE}/brand/mustar-email.png?v=2" width="224" height="28" alt="${SITE_NAME}" style="display:block;margin:0 auto;border:0;width:224px;height:28px;font-family:${SANS};font-size:24px;font-weight:800;line-height:28px;color:#ffffff"></a>
      <p style="margin:12px 0 0;font-family:${SANS};font-size:11px;letter-spacing:.2em;color:#b9c2e6">PLAN <span style="color:#a78bfa">&bull;</span> ORGANISE <span style="color:#a78bfa">&bull;</span> ACHIEVE</p>
    </td></tr>
    <tr><td><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${stripe}</tr></table></td></tr>
    <tr><td bgcolor="${C.card}" style="background:${C.card};border:1px solid ${C.line};border-top:0;border-radius:0 0 20px 20px;padding:30px 28px 32px">
      <p style="margin:0 0 8px;font-family:${SANS};font-size:12px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:${C.purple}">${escapeHtml(eyebrow)}</p>
      ${body}
    </td></tr>
    <tr><td align="center" style="padding:22px 8px 0;font-family:${SANS};font-size:12px;line-height:1.8;color:${C.faint}">
      <a href="${SITE}" style="${LINK}">Open ${SITE_NAME}</a> &nbsp;&middot;&nbsp; <a href="${SITE}/privacy" style="${LINK}">Privacy</a> &nbsp;&middot;&nbsp; <a href="${SITE}/terms" style="${LINK}">Terms</a><br>
      &copy; ${new Date().getFullYear()} ${SITE_NAME}. All rights reserved.
    </td></tr>
  </table>
</td></tr>
</table>
</body></html>`;
}

export function codeEmail(otp: string, kind: "signin" | "reset" | "signup" = "signin") {
  const reset = kind === "reset";
  const signup = kind === "signup";
  const name = signup ? "email confirmation code" : reset ? "password reset code" : "sign-in code";
  const ignore = `If you didn't ${signup ? "ask to create an account" : reset ? "ask to reset your password" : "try to sign in"}, you can ignore this email`;
  const body = `
      ${heading(`Your ${name}`)}
      ${lead(`Enter this code in ${SITE_NAME} to ${signup ? "confirm your email" : reset ? "choose a new password" : "finish signing in"}.`)}
      ${codeBox(otp)}
      ${note(`It expires in ${CODE_TTL_MIN} minutes. ${ignore}; your account is safe.`)}`;
  return {
    subject: `${otp} is your ${SITE_NAME} ${name}`,
    html: layout({ preheader: `Your code is ${otp}. It expires in ${CODE_TTL_MIN} minutes.`, eyebrow: signup ? "Confirm email" : reset ? "Password" : "Sign in", body }),
    text: `Your ${SITE_NAME} ${name}: ${otp}\n\nIt expires in ${CODE_TTL_MIN} minutes. ${ignore}.`,
  };
}

export function accessEmail(code: string) {
  const body = `
      ${heading(`Your access code`)}
      ${lead(`Tap Your profile and enter this code, then sign in with your password.`)}
      ${codeBox(code)}
      ${note(`You can change it any time in Settings. If you didn't ask for this, you can ignore this email.`)}`;
  return {
    subject: `Your ${SITE_NAME} access code`,
    html: layout({ preheader: "Tap Your profile and enter it.", eyebrow: "Access code", body }),
    text: `Your ${SITE_NAME} access code: ${code}\n\nTap Your profile and enter it, then sign in with your password. If you didn't ask for this, you can ignore this email.`,
  };
}

export function remindersEmail(items: { time: string; title: string; note?: string; before: number; color: string }[]) {
  const rows = items.map((i) => `
      <tr>
        <td style="padding:12px 0;border-top:1px solid ${C.line};width:84px;vertical-align:top;font-family:${SANS};font-size:14px;font-weight:700;color:${C.purple}">${escapeHtml(i.time)}<br><span style="font-size:12px;font-weight:600;color:${C.faint}">${alertLabel(i.before)}</span></td>
        <td style="padding:12px 0 12px 12px;border-top:1px solid ${C.line};border-left:4px solid ${escapeHtml(i.color)};font-family:${SANS};font-size:15px;line-height:1.5;font-weight:600;color:${C.navy}">${escapeHtml(i.title)}${i.note ? `<br><span style="font-size:13px;font-weight:400;color:${C.text};white-space:pre-line">${escapeHtml(i.note)}</span>` : ""}</td>
      </tr>`).join("");
  const one = items.length === 1 ? items[0] : null;
  const title = one ? (one.before ? `Starts in ${leadText(one.before)}` : "Time for this") : `${items.length} things coming up`;
  const body = `
      ${heading(title)}
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows}</table>
      <div style="margin-top:24px"><a href="${SITE}" style="display:inline-block;padding:13px 24px;border-radius:999px;background:${C.purple};font-family:${SANS};font-size:14px;font-weight:700;color:#ffffff;text-decoration:none">Open ${SITE_NAME}</a></div>`;
  return {
    subject: one ? `${alertLabel(one.before)}: ${one.title}` : `${items.length} things on your schedule`,
    html: layout({ preheader: items.map((i) => `${i.time} ${i.title}`).join(" · "), eyebrow: "Schedule", body }),
    text: items.map((i) => `${i.time}  ${i.title} (${alertLabel(i.before).toLowerCase()})${i.note ? `\n${i.note}` : ""}`).join("\n") + `\n\n${SITE}`,
  };
}
