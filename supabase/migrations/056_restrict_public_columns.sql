-- 056_restrict_public_columns.sql
-- The public key reads only the columns the public pages use, and only published
-- rows of events and opportunities. Owner ids and contact addresses of
-- unpublished items stop being readable through the public key.
--
-- Public readers (checked in src and dist): opportunities-display.js reads
-- published opportunities. Nothing public reads events, projects or
-- activity_log through the public key.

DO $$
DECLARE
  t text;
  excluded text[];
  cols text;
BEGIN
  FOR t, excluded IN
    SELECT * FROM (VALUES
      ('events',        ARRAY['memberstack_id', 'member_contact_email']),
      ('opportunities', ARRAY['memberstack_id']),
      ('projects',      ARRAY['memberstack_id'])
    ) AS v(t, excluded)
  LOOP
    EXECUTE format('REVOKE SELECT ON TABLE public.%I FROM anon, authenticated', t);
    SELECT string_agg(quote_ident(column_name), ', ' ORDER BY ordinal_position) INTO cols
      FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = t AND column_name <> ALL (excluded);
    EXECUTE format('GRANT SELECT (%s) ON TABLE public.%I TO anon, authenticated', cols, t);
  END LOOP;
END $$;

-- The activity feed is read by staff through a verified function only.
REVOKE SELECT ON TABLE public.activity_log FROM anon, authenticated;

-- Unpublished events and opportunities are not readable through the public key.
DROP POLICY IF EXISTS "read_events" ON public.events;
CREATE POLICY "read_events" ON public.events
  FOR SELECT TO anon, authenticated
  USING (is_draft = false AND is_archived = false);

DROP POLICY IF EXISTS "Members can view all non-archived opportunities" ON public.opportunities;
