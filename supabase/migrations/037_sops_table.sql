-- SOPs table for MTNS MADE admin dashboard
-- Read-only reference procedures, visible to staff.

CREATE TABLE public.sops (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title       text NOT NULL,
  category    text,
  content     text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

-- RLS: open read for anon (dashboard is behind Webflow password protection, matching support_tasks).
-- No write policy: only the service role writes to this table.
ALTER TABLE public.sops ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read SOPs" ON public.sops
  FOR SELECT TO anon USING (true);

CREATE OR REPLACE FUNCTION public.touch_sop()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER sop_updated
  BEFORE UPDATE ON public.sops
  FOR EACH ROW EXECUTE FUNCTION public.touch_sop();

-- The procedures themselves are added in the database, not here: this repo is
-- public.
