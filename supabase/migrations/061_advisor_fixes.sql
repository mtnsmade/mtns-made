-- 061_advisor_fixes.sql
-- Database advisor clean-up.
-- Apply after the admin dashboard reads message counts through admin-data.

-- Security-definer functions: only the server roles may call them directly.
REVOKE EXECUTE ON FUNCTION public.admin_message_stats(timestamptz) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.trigger_sync_to_webflow() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.update_updated_at() FROM PUBLIC, anon, authenticated;

-- Fixed search path on the timestamp triggers.
ALTER FUNCTION public.touch_sop() SET search_path = public, pg_temp;
ALTER FUNCTION public.touch_support_task() SET search_path = public, pg_temp;
ALTER FUNCTION public.update_opportunities_updated_at() SET search_path = public, pg_temp;

-- Duplicate read policies (each pair is identical: everyone can read).
DROP POLICY IF EXISTS "read_all_projects" ON public.projects;
DROP POLICY IF EXISTS "read_project_categories" ON public.project_sub_directories;

-- Indexes for foreign keys used in lookups and deletes.
CREATE INDEX IF NOT EXISTS opportunities_suburb_id_idx ON public.opportunities (suburb_id);
CREATE INDEX IF NOT EXISTS support_task_comments_task_id_idx ON public.support_task_comments (task_id);
CREATE INDEX IF NOT EXISTS support_tasks_member_id_idx ON public.support_tasks (member_id);
