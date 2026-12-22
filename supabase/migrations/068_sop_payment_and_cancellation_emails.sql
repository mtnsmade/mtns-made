-- 068_sop_payment_and_cancellation_emails.sql
--
-- Brings the "Member Non-Payment Lifecycle" SOP up to date: the
-- payment-problem emails are switched on (22 December 2026), and cancelling
-- ahead of the end date now sends a confirmation. Safe to re-run.

UPDATE public.sops SET content = replace(replace(replace(content,
$a$- Rollout: the emails are a DRY RUN until the PAYMENT_EMAILS_LIVE secret is set to true. In a dry run nothing is sent, and the admin address gets a nightly list of who would be emailed. Members who were already failing when this was built were marked as handled and are not emailed.$a$,
$b$- These emails have been switched on since 22 December 2026 (the PAYMENT_EMAILS_LIVE secret is true). The admin address gets a list of who was emailed. To pause them, set the secret to false: the job then only lists who would be emailed.$b$),
$a$- After a week of dry-run lists look sensible, set PAYMENT_EMAILS_LIVE=true to start sending the payment-problem emails.
$a$, ''),
$a$STAGE 2: THE SUBSCRIPTION IS CANCELLED

Day 0:$a$,
$b$STAGE 2: THE SUBSCRIPTION IS CANCELLED

If the member cancels it themselves
- Cancelling in the customer portal does not end the membership straight away. It runs to the end of the period they have paid for, and their profile stays live until then.
- They are sent one email from hello@ confirming the cancellation and the end date, with a link to keep their membership if they change their mind.
- On the end date, Day 0 below happens.

Day 0:$b$)
WHERE title = 'Member Non-Payment Lifecycle';
