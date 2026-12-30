-- Runs the lapsed-member job (Day 20 warning, then deletion 10 or more days later)
-- daily at 19:15 UTC, starting with the run on the morning of 5 January 2027 AEDT.
-- pg_cron has no start date, so earlier runs do nothing. Replaces 036, which sent no
-- internal secret and would now be refused. To stop it:
--   SELECT cron.unschedule('daily-lapsed-member-cleanup');
SELECT cron.schedule(
  'daily-lapsed-member-cleanup',
  '15 19 * * *',
  $$
  SELECT net.http_post(
    url := 'https://epszwomtxkpjegbjbixr.supabase.co/functions/v1/lapsed-member-cleanup',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-internal-secret', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'internal_fn_secret')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 150000
  ) AS request_id
  WHERE now() >= '2027-01-04 19:00:00+00'::timestamptz;
  $$
);

UPDATE public.sops
SET updated_at = now(), content = replace(replace(replace(content,
  'STAGE 3: FINAL WARNING AND DELETION (currently not running)',
  'STAGE 3: FINAL WARNING AND DELETION (runs daily from 5 January 2027)'),
  $a$IMPORTANT: the daily job that sends the Day 20 warning and does the deletion is NOT scheduled right now (only the daily reconcile job runs). So at present nobody is warned or deleted, and archived profiles simply stay archived. Do not tell members a deletion date until a decision has been made to switch it on. The Day 20 email also still links to the old dead /members/plans page and needs its link and copy updated before it is ever used.$a$,
  $b$The daily job that does this first runs on the morning of Tuesday 5 January 2027. That first run warns everyone who lapsed more than 20 days earlier, about 67 people, so expect replies that week. The first deletions follow about 10 days later. Deletion cannot be undone. To stop the job, run this in the Supabase SQL editor: SELECT cron.unschedule('daily-lapsed-member-cleanup');
- If a warning email fails to send, the member is not marked as warned and the job tries again the next day.
- Anyone who rejoins before the removal date is skipped, and their profile is restored.$b$),
  $a$- Decide whether the 20-day and 30-day clean-up job runs at all, and update the Day 20 email before it does.
$a$, '')
WHERE title = 'Member Non-Payment Lifecycle';
