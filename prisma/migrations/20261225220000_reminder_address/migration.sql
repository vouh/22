-- The site moved to mustarplan.vercel.app; the reminder sender has to be called there.
-- Same job name, so this updates the existing job.
select cron.schedule('year22-reminders', '*/5 * * * *', $$
  select net.http_post(
    url     := 'https://mustarplan.vercel.app/api/cron/reminders',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'year22_cron_secret'),
      'Content-Type', 'application/json'),
    body    := '{}'::jsonb
  );
$$);
