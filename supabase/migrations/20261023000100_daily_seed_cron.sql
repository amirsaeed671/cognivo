-- ============================================================================
-- Seed each day's challenge at 00:01 UTC (retry at 00:15) instead of waiting
-- for the first player to trigger it.
--
-- The job calls the seed-daily-challenge Edge Function with the project's
-- anon JWT: a non-admin call seeds today's UTC date if it isn't seeded yet,
-- which is exactly what's needed. URL and key come from Supabase Vault so no
-- project-specific values live in this repo. Create them once (SQL editor or
-- `supabase db query --linked`):
--
--   select vault.create_secret('https://<project-ref>.supabase.co', 'project_url');
--   select vault.create_secret('<legacy anon JWT>', 'cron_function_key');
-- ============================================================================

create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.unschedule(jobname)
from cron.job
where jobname in ('seed-daily-challenge', 'seed-daily-challenge-retry');

select cron.schedule(
  'seed-daily-challenge',
  '1 0 * * *',
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url')
           || '/functions/v1/seed-daily-challenge',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'cron_function_key')
    ),
    body := '{}'::jsonb
  );
  $$
);

-- Idempotent: a no-op if the first run already seeded the day.
select cron.schedule(
  'seed-daily-challenge-retry',
  '15 0 * * *',
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url')
           || '/functions/v1/seed-daily-challenge',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'cron_function_key')
    ),
    body := '{}'::jsonb
  );
  $$
);
