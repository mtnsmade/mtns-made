-- 054_sync_triggers_internal_auth.sql
-- The three Webflow sync triggers (members, projects, events) now call the
-- sync-to-webflow function with the shared internal secret, read from Supabase
-- Vault at run time, instead of a fixed header stored in the trigger.
-- The request body is the same as before.
--
-- Prerequisite: Vault secret 'internal_fn_secret' (created for 050).
-- Apply BEFORE deploying the sync-to-webflow function that checks the secret.

CREATE OR REPLACE FUNCTION public.trigger_sync_to_webflow()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  request_id bigint;
BEGIN
  SELECT net.http_post(
    url := 'https://epszwomtxkpjegbjbixr.supabase.co/functions/v1/sync-to-webflow',
    body := jsonb_build_object(
      'old_record', OLD,
      'record', NEW,
      'type', TG_OP,
      'table', TG_TABLE_NAME,
      'schema', TG_TABLE_SCHEMA
    ),
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-internal-secret', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'internal_fn_secret')
    ),
    timeout_milliseconds := 5000
  ) INTO request_id;

  INSERT INTO supabase_functions.hooks (hook_table_id, hook_name, request_id)
  VALUES (TG_RELID, TG_NAME, request_id);

  RETURN NEW;
END
$function$;

DROP TRIGGER IF EXISTS "sync-members-to-webflow" ON public.members;
CREATE TRIGGER "sync-members-to-webflow"
  AFTER INSERT OR DELETE OR UPDATE ON public.members
  FOR EACH ROW EXECUTE FUNCTION public.trigger_sync_to_webflow();

DROP TRIGGER IF EXISTS "sync-projects-to-webflow" ON public.projects;
CREATE TRIGGER "sync-projects-to-webflow"
  AFTER INSERT OR DELETE OR UPDATE ON public.projects
  FOR EACH ROW EXECUTE FUNCTION public.trigger_sync_to_webflow();

DROP TRIGGER IF EXISTS "sync-events-to-webflow" ON public.events;
CREATE TRIGGER "sync-events-to-webflow"
  AFTER INSERT OR DELETE OR UPDATE ON public.events
  FOR EACH ROW EXECUTE FUNCTION public.trigger_sync_to_webflow();
