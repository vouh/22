# Admin dashboard setup

1. Run `schema.sql` in the Supabase SQL Editor.
2. In Supabase Dashboard → Authentication → Users, make sure your account exists. If there is no account yet, create the first account in the dashboard.
3. In the SQL Editor, replace the email and run the bootstrap statement at the end of `schema.sql`. This grants the first admin access.
4. In Supabase Auth settings, turn off public signups. The app no longer displays an account creation form; disabling signup in Supabase also blocks direct API signups.
5. Configure the server environment with `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, and `RESEND_FROM_EMAIL`. Keep the service role key server-only.
6. Set `CRON_SECRET` to a random secret. Configure a scheduler to call `GET /api/cron/reminders` every minute with `Authorization: Bearer <CRON_SECRET>`. The reminder job sends an email when the configured local time is reached. Resend must have the sender domain verified.

The dashboard is at `/admin`. It supports admin invitations, email password reset links, dated goals, recurring daily activities, and scheduled email reminders. Reminder emails are sent by the scheduled endpoint; the site host must support this route and an external scheduler must invoke it.
