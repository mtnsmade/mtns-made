-- 060_support_comment_visible_to_member.sql
--
-- Support ticket comments are internal staff notes unless staff tick
-- "Reply to member" in the admin dashboard. Only those comments are shown to
-- the member on their Support page and emailed to them.
--
-- Existing comments stay hidden (default false): they were written as
-- internal notes and were never shown to a member.

ALTER TABLE public.support_task_comments
  ADD COLUMN IF NOT EXISTS visible_to_member BOOLEAN NOT NULL DEFAULT false;

COMMENT ON COLUMN public.support_task_comments.visible_to_member IS
  'True when staff sent this comment as a reply to the member: shown on the member Support page and emailed to them.';
