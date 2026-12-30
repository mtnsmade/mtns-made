-- 044_revoke_anon_write_grants.sql
-- Removes write access from the public key wherever the browser doesn't need
-- it. Later migrations (049, 055 to 058) finish the job: all member writes now
-- go through edge functions.
--
-- Table GRANTs are checked BEFORE RLS policies, so revoking a grant is a hard
-- stop. Edge functions use the service role, which is not affected.
-- `authenticated` is revoked identically: Supabase Auth is unused here
-- (Memberstack is the identity provider), but that role carries the same grants.

BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Tables the browser never writes to. Reference/lookup data, join tables
--    maintained server-side, and internal logs. Reads are left intact.
-- ---------------------------------------------------------------------------
REVOKE INSERT, UPDATE, DELETE ON TABLE
    public.activity_log,
    public.consistency_reports,
    public.creative_space_categories,
    public.directories,
    public.event_members,
    public.member_directories,
    public.membership_types,
    public.sops,
    public.sub_directories,
    public.suburbs,
    public.supplier_categories
  FROM anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Tables the browser writes, but not with every verb.
-- ---------------------------------------------------------------------------

-- Members are only ever created/updated from onboarding and profile editing.
-- Deletion is handled server-side (lapsed-member-cleanup, memberstack-webhook).
REVOKE DELETE ON TABLE public.members FROM anon, authenticated;

-- Projects are created/updated by their owner in the browser; deletion goes
-- through admin-tools' delete-project action on the service role.
REVOKE DELETE ON TABLE public.projects FROM anon, authenticated;

-- Messages are written by contact-member (service role). The browser only
-- marks them read and appends replies, both UPDATEs.
REVOKE INSERT, DELETE ON TABLE public.messages FROM anon, authenticated;

-- The category/join tables are maintained delete-then-insert; UPDATE is never
-- used against them from the client.
REVOKE UPDATE ON TABLE
    public.member_space_categories,
    public.member_sub_directories,
    public.member_supplier_categories,
    public.project_sub_directories,
    public.support_task_comments
  FROM anon, authenticated;

COMMIT;
