-- 052_scheduled_jobs_internal_auth.sql
-- Scheduled jobs now send the shared internal secret, read from Supabase Vault
-- at run time, so the value never appears in this repo or in a job definition.
-- Schedules, URLs and bodies are unchanged. Same pattern as 050.
--
-- Prerequisite: Vault secret 'internal_fn_secret' (created for 050).

DO $$
DECLARE
  j RECORD;
BEGIN
  FOR j IN
    SELECT * FROM (VALUES
      ('weekly-profile-reminder',             'profile-reminder',             '{"mode": "scheduled"}'),
      ('daily-consistency-check',             'check-consistency',            '{"mode": "scheduled"}'),
      ('project-reminder-weekly',             'project-reminder',             '{"mode": "scheduled"}'),
      ('daily-onboarding-reminder',           'onboarding-reminder',          '{"mode": "scheduled"}'),
      ('daily-subscription-reconcile',        'subscription-reconcile',       '{}'),
      ('weekly-member-visibility-stocktake',  'member-visibility-stocktake',  '{}'),
      ('daily-abandoned-signup-reminder',     'abandoned-signup-reminder',    '{"mode": "scheduled"}')
    ) AS t(jobname, fn, body)
  LOOP
    PERFORM cron.alter_job(
      (SELECT jobid FROM cron.job WHERE jobname = j.jobname),
      command := format($cmd$
  SELECT net.http_post(
    url := 'https://epszwomtxkpjegbjbixr.supabase.co/functions/v1/%s',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-internal-secret', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'internal_fn_secret')
    ),
    body := '%s'::jsonb
  ) AS request_id;
  $cmd$, j.fn, j.body)
    );
  END LOOP;
END $$;
