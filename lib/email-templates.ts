// Server-only: branded HTML for emails sent through Resend.
// Email clients ignore <style> and web fonts, so everything is inline and table-based.
import { alertLabel } from "./model";
import { SITE_NAME } from "./plans";
import { escapeHtml } from "./resend";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://22-kibiru.vercel.app";
/** Keep in sync with Supabase → Auth → Providers → Email → "Email OTP Expiration". */
export const CODE_TTL_MIN = 10;

const C = { night: "#0b0603", panel: "#1a0f08", line: "#3a2414", cream: "#FFF5E8", muted: "#bfae9b", gold: "#FFD27A", flame: "#FF9A1F" };
const SERIF = "Georgia,'Times New Roman',serif";
const SANS = "-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

/** Shared frame: logo, eyebrow, panel with content, footer. */
function layout({ preheader, eyebrow, body }: { preheader: string; eyebrow: string; body: string }) {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark light"></head>
<body style="margin:0;padding:0;background:${C.night}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeHtml(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.night}">
<tr><td align="center" style="padding:32px 16px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:440px">
    <tr><td align="center" style="padding-bottom:20px">
      <span style="font-family:${SANS};font-size:22px;font-weight:800;color:${C.cream}">Mu<span style="color:${C.flame}">st&#9733;r</span> Plan</span>
    </td></tr>
    <tr><td style="background:${C.panel};border:1px solid ${C.line};border-radius:20px;padding:32px 28px;background-image:radial-gradient(70% 90% at 100% 0%,rgba(255,154,31,.16),transparent 60%)">
      <p style="margin:0 0 6px;font-family:${SANS};font-size:11px;font-weight:600;letter-spacing:.22em;text-transform:uppercase;color:${C.flame}">${escapeHtml(eyebrow)}</p>
      ${body}
    </td></tr>
    <tr><td align="center" style="padding:20px 8px 0;font-family:${SANS};font-size:12px;line-height:1.6;color:#7d6c5c">
      <a href="${SITE}" style="color:${C.gold};text-decoration:none">${SITE_NAME}</a> · one day at a time
    </td></tr>
  </table>
</td></tr>
</table>
</body></html>`;
}

export function codeEmail(otp: string, kind: "signin" | "reset" = "signin") {
  const reset = kind === "reset";
  const name = reset ? "password reset code" : "sign-in code";
  const ignore = `If you didn't ${reset ? "ask to reset your password" : "try to sign in"}, you can ignore this email`;
  const body = `
      <h1 style="margin:0 0 12px;font-family:${SERIF};font-size:26px;font-weight:600;color:${C.cream}">Your ${name}</h1>
      <p style="margin:0 0 24px;font-family:${SANS};font-size:15px;line-height:1.6;color:${C.muted}">Enter this code in ${SITE_NAME} to ${reset ? "choose a new password" : "finish signing in"}.</p>
      <div style="margin:0 0 24px;padding:18px 8px;border-radius:14px;background:${C.night};border:1px solid rgba(255,154,31,.35);text-align:center">
        <span style="font-family:${SERIF};font-size:36px;font-weight:700;letter-spacing:12px;color:${C.gold};padding-left:12px">${escapeHtml(otp)}</span>
      </div>
      <p style="margin:0;font-family:${SANS};font-size:13px;line-height:1.6;color:${C.muted}">It expires in ${CODE_TTL_MIN} minutes. ${ignore}; your account is safe.</p>`;
  return {
    subject: `${otp} is your ${SITE_NAME} ${name}`,
    html: layout({ preheader: `Your code is ${otp}. It expires in ${CODE_TTL_MIN} minutes.`, eyebrow: reset ? "Password" : "Sign in", body }),
    text: `Your ${SITE_NAME} ${name}: ${otp}\n\nIt expires in ${CODE_TTL_MIN} minutes. ${ignore}.`,
  };
}

export function accessEmail(code: string) {
  const body = `
      <h1 style="margin:0 0 12px;font-family:${SERIF};font-size:26px;font-weight:600;color:${C.cream}">Your access code</h1>
      <p style="margin:0 0 24px;font-family:${SANS};font-size:15px;line-height:1.6;color:${C.muted}">Tap Go to your site and enter this code, then sign in with your password.</p>
      <div style="margin:0 0 24px;padding:18px 8px;border-radius:14px;background:${C.night};border:1px solid rgba(255,154,31,.35);text-align:center">
        <span style="font-family:${SERIF};font-size:36px;font-weight:700;letter-spacing:12px;color:${C.gold};padding-left:12px">${escapeHtml(code)}</span>
      </div>
      <p style="margin:0;font-family:${SANS};font-size:13px;line-height:1.6;color:${C.muted}">You can change it any time in Settings. If you didn't ask for this, you can ignore this email.</p>`;
  return {
    subject: `Your ${SITE_NAME} access code`,
    html: layout({ preheader: "Tap Go to your site and enter it.", eyebrow: "Access code", body }),
    text: `Your ${SITE_NAME} access code: ${code}\n\nTap Go to your site and enter it, then sign in with your password. If you didn't ask for this, you can ignore this email.`,
  };
}

export function remindersEmail(items: { time: string; title: string; before: number; color: string }[]) {
  const rows = items.map((i) => `
      <tr>
        <td style="padding:12px 0;border-top:1px solid ${C.line};width:84px;vertical-align:top;font-family:${SANS};font-size:14px;font-weight:700;color:${C.flame}">${escapeHtml(i.time)}<br><span style="font-size:12px;font-weight:600;color:${C.muted}">${alertLabel(i.before)}</span></td>
        <td style="padding:12px 0 12px 12px;border-top:1px solid ${C.line};border-left:4px solid ${escapeHtml(i.color)};font-family:${SANS};font-size:15px;line-height:1.5;color:${C.cream}">${escapeHtml(i.title)}</td>
      </tr>`).join("");
  const one = items.length === 1 ? items[0] : null;
  const title = one ? (one.before ? `Starts in ${one.before} minutes` : "Time for this") : `${items.length} things coming up`;
  const body = `
      <h1 style="margin:0 0 18px;font-family:${SERIF};font-size:26px;font-weight:600;color:${C.cream}">${title}</h1>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows}</table>
      <div style="margin-top:24px"><a href="${SITE}" style="display:inline-block;padding:11px 20px;border-radius:999px;background:${C.flame};background-image:linear-gradient(135deg,#FFD27A,#FF9A1F 55%,#F07A12);font-family:${SANS};font-size:14px;font-weight:800;color:#1a0c02;text-decoration:none">Open ${SITE_NAME}</a></div>`;
  return {
    subject: one ? `${alertLabel(one.before)}: ${one.title}` : `${items.length} things on your schedule`,
    html: layout({ preheader: items.map((i) => `${i.time} ${i.title}`).join(" · "), eyebrow: "Schedule", body }),
    text: items.map((i) => `${i.time}  ${i.title} (${alertLabel(i.before).toLowerCase()})`).join("\n") + `\n\n${SITE}`,
  };
}
