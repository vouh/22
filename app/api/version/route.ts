export const dynamic = "force-dynamic";

/** The build that is live now, compared with the one an open app was built from. */
export const GET = () => Response.json({ build: process.env.BUILD }, { headers: { "Cache-Control": "no-store" } });
