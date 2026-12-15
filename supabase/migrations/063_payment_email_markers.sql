-- 063_payment_email_markers.sql
--
-- Remembers which payment-problem emails each failing member has already been
-- sent, so the nightly job (subscription-reconcile) never sends the same email
-- twice. See supabase/functions/_shared/payment-emails.ts for the emails and
-- the rules for who is due one.
--
-- Rows that already exist when this runs belong to members whose payment was
-- failing before the emails existed. They are marked as handled, so nobody gets
-- a surprise email from the new system about a failure staff are already
-- dealing with. Only failures first seen after this point are emailed.
--
-- member_payment_status is service-role only (no grants, RLS on); the new
-- columns inherit that.

ALTER TABLE public.member_payment_status
  ADD COLUMN IF NOT EXISTS first_email_sent_at    TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS reminder_email_sent_at TIMESTAMPTZ;

COMMENT ON COLUMN public.member_payment_status.first_email_sent_at IS
  'When the "your payment didn''t go through" email was sent (or the row was backfilled as handled). NULL = not sent.';
COMMENT ON COLUMN public.member_payment_status.reminder_email_sent_at IS
  'When the one-week reminder email was sent (or the row was backfilled as handled). NULL = not sent.';

UPDATE public.member_payment_status
SET first_email_sent_at = now(), reminder_email_sent_at = now()
WHERE first_email_sent_at IS NULL AND reminder_email_sent_at IS NULL;
