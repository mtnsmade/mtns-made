-- One claim per member while sync-to-webflow creates their Webflow page, so that two
-- syncs running at the same moment cannot both create one. Rows are short-lived:
-- the function removes its claim when it finishes.
CREATE TABLE IF NOT EXISTS public.member_page_claims (
  member_id uuid PRIMARY KEY REFERENCES public.members(id) ON DELETE CASCADE,
  claimed_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.member_page_claims ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.member_page_claims FROM anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.member_page_claims TO service_role;
