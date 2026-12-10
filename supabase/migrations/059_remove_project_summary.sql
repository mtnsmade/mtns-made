-- 059_remove_project_summary.sql
-- Stop generating AI project summaries. Projects keep any short_description
-- they already have; new projects show their own description on cards.
DROP TRIGGER IF EXISTS trigger_project_summary_generation ON public.projects;
DROP FUNCTION IF EXISTS public.trigger_generate_project_summary();
