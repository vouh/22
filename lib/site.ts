// Server-only: this site's public address, for links in emails and share pictures.
// Vercel gives the current production address, so it follows a change of name there.
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export const SITE_URL = host ? `https://${host}` : process.env.NEXT_PUBLIC_SITE_URL || "https://mustarplan.vercel.app";
