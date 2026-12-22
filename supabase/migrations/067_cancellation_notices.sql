-- 067_cancellation_notices.sql
--
-- Remembers which members have been told that their cancellation went through
-- and when their membership ends. Memberstack can send the same event twice
-- within milliseconds, and sends further events before the end date, so the
-- webhook claims a row here before it emails anyone. The row is removed if the
-- member changes their mind, so a later cancellation is confirmed again.
--
-- Service role only, like member_payment_status: that a member has cancelled
-- must not be readable with the public key.

CREATE TABLE IF NOT EXISTS public.member_cancellation_notices (
  memberstack_id TEXT PRIMARY KEY
                 REFERENCES public.members (memberstack_id) ON DELETE CASCADE,
  ends_at        TIMESTAMPTZ NOT NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.member_cancellation_notices IS
  'Members who have been sent a cancellation confirmation, and the end date they were given. Service role only - never expose to anon.';

REVOKE ALL ON TABLE public.member_cancellation_notices FROM anon, authenticated;
ALTER TABLE public.member_cancellation_notices ENABLE ROW LEVEL SECURITY;
