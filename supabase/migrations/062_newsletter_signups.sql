-- 062_newsletter_signups.sql
-- Sign-up log for the footer newsletter form, used only to limit repeat
-- sign-ups. Stores hashes, not addresses. Server access only.

CREATE TABLE IF NOT EXISTS public.newsletter_signups (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email_hash text NOT NULL,
  ip_hash text,
  source text NOT NULL DEFAULT 'footer',
  ok boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.newsletter_signups ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.newsletter_signups FROM anon, authenticated;

CREATE INDEX IF NOT EXISTS newsletter_signups_email_idx ON public.newsletter_signups (email_hash, created_at);
CREATE INDEX IF NOT EXISTS newsletter_signups_ip_idx ON public.newsletter_signups (ip_hash, created_at);
