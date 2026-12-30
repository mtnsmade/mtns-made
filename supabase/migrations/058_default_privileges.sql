-- 058_default_privileges.sql
-- New tables created in public by postgres no longer give the public key any
-- access by default. Each new table has to be granted what it needs.

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;
