-- 053_project_summary_trigger_internal_auth.sql
-- The project summary trigger now sends the shared internal secret, read from
-- Supabase Vault at run time, when it calls generate-project-summary.
-- Otherwise unchanged from 029. The trigger itself stays attached.

CREATE OR REPLACE FUNCTION public.trigger_generate_project_summary()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  -- Trigger when:
  --   INSERT: has a description (>= 20 chars) and no short_description yet
  --   UPDATE: description changed and short_description is still null
  IF (
    TG_OP = 'INSERT'
    AND NEW.description IS NOT NULL
    AND char_length(NEW.description) >= 20
    AND NEW.short_description IS NULL
  ) OR (
    TG_OP = 'UPDATE'
    AND NEW.description IS DISTINCT FROM OLD.description
    AND char_length(NEW.description) >= 20
    AND NEW.short_description IS NULL
  ) THEN
    PERFORM net.http_post(
      url     := 'https://epszwomtxkpjegbjbixr.supabase.co/functions/v1/generate-project-summary',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-internal-secret', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'internal_fn_secret')
      ),
      body    := jsonb_build_object(
        'record', jsonb_build_object(
          'id',                NEW.id,
          'description',       NEW.description,
          'short_description', NEW.short_description
        )
      )
    );

    RAISE LOG 'Triggered generate-project-summary for project %', NEW.id;
  END IF;

  RETURN NEW;
END;
$function$;
