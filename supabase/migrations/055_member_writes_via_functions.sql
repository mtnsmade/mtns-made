-- 055_member_writes_via_functions.sql
-- Members' events, opportunities, projects, category links and images are now
-- saved through verified functions, so the public key no longer writes them.
-- Apply only after the front end and functions that use the new paths are live
-- and every live page has been checked for pinned script embeds.

REVOKE INSERT, UPDATE, DELETE ON TABLE
  public.events,
  public.opportunities,
  public.projects,
  public.project_sub_directories,
  public.member_sub_directories,
  public.member_space_categories,
  public.member_supplier_categories
FROM anon, authenticated;

-- Storage: public read stays; writes go through signed upload URLs.
DROP POLICY IF EXISTS "Allow upload event-images" ON storage.objects;
DROP POLICY IF EXISTS "Allow update event-images" ON storage.objects;
DROP POLICY IF EXISTS "Allow delete event-images" ON storage.objects;
DROP POLICY IF EXISTS "Allow upload member-images" ON storage.objects;
DROP POLICY IF EXISTS "Allow update member-images" ON storage.objects;
DROP POLICY IF EXISTS "Allow delete member-images" ON storage.objects;
DROP POLICY IF EXISTS "Allow uploads to project-images bucket" ON storage.objects;
DROP POLICY IF EXISTS "Allow updates to project-images bucket" ON storage.objects;
DROP POLICY IF EXISTS "Allow deletes from project-images bucket" ON storage.objects;
