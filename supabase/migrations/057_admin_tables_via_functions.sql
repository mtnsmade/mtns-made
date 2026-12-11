-- 057_admin_tables_via_functions.sql
-- Support tasks, task comments and SOPs are read and written by staff through a
-- verified function only. Support screenshots move to a private bucket; staff
-- see them through short-lived signed addresses.
-- Apply only after the admin dashboard that uses the new paths is live.

REVOKE ALL ON TABLE public.support_tasks, public.support_task_comments, public.sops FROM anon, authenticated;

UPDATE storage.buckets SET public = false WHERE id = 'support-screenshots';
DROP POLICY IF EXISTS "Anon upload support screenshots" ON storage.objects;
DROP POLICY IF EXISTS "Public read support screenshots" ON storage.objects;
