# MTNS MADE - Project Memory

## Plan Mode Instructions
When entering plan mode for any task, identify repeatable parts of the plan and build skills for them using the `/skill-creator` skill before executing.

## Project Overview
MTNS MADE is a Blue Mountains creative community platform with:
- **Memberstack** for authentication/payments
- **Supabase** for database and storage
- **Webflow** for CMS and frontend

## Credentials
All API keys and tokens are in `cred.env` (gitignored). **Always read this file first** before searching elsewhere for keys, URLs, or tokens. It sits in the root of the main checkout; git worktrees don't have a copy.
Contains: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `WEBFLOW_API_TOKEN`, `WEBFLOW_*_COLLECTION_ID`, `WEBFLOW_SITE_ID`, `MAILCHIMP_*`.
Anthropic API key is in `scripts/populate-subdirectories/.env` — model must be from the Claude 4 series (key has no access to Claude 3).
Supabase CLI and Management API token is `SUPABASE_ACCESS_TOKEN` in `cred.env`. Load it before any `supabase` command. Don't run `supabase login` or use the macOS keychain login: that is one login for the whole Mac and belongs to another project (Crofter).

## Key Files
- `supabase/functions/memberstack-webhook/index.ts` - Member lifecycle events
- `supabase/functions/sync-to-webflow/index.ts` - Sync members, projects and events to Webflow
- `src/scripts/member-edit-profile-supabase.js` - Profile editing
- `src/scripts/member-projects-supabase.js` - Project CRUD
- `src/scripts/member-events-supabase.js` - Event submissions
- `src/scripts/admin-dashboard.js` - Admin interface

## How the live site loads scripts

See section 4 of `docs/HANDOVER.md`. In short: live pages load our scripts from GitHub Pages (`mtnsmade.github.io/mtns-made/scripts/<name>.js`), built from `src/scripts/` on every push to `main`. Never use jsDelivr for our own scripts. Check the live HTML before any database permission change.

## Pending Tasks

See `ROADMAP.md` for all planned work, priorities, and implementation notes.

Key open items:
- **R-001** — Migrate email sending to Gmail API (replacing Resend, hitting 100/day limit)
- **R-002** — Missing emails + admin address consistency (best after R-001)
- **R-003** — Workflow CRUD analysis (`"run the workflow CRUD analysis"`)
- **R-004** — Mailchimp member lifecycle sequences
- **R-005** — Intermittent `profile_complete` evaluation bug

---

## Known Issues
- Auto-publish works: `publish-site` uses its own Supabase secret (`MTNSMADE_NEW_API`), and was fixed June to July 2026. The `WEBFLOW_API_TOKEN` in `cred.env` still lacks `sites:write`, so a 403 from that token says nothing about `publish-site`. Check custom domain publish times, not the site-level `lastPublished`.
- `publish-site` publishes the whole site, including unfinished Designer work, and returns 200 even if Webflow refuses

## Bugs Fixed (March 2026)

### profile_complete Bug (FIXED)
**Issue:** Members had all profile requirements but `profile_complete` stayed `false`.

**Root Causes Found:**
1. `member-onboarding-supabase.js` was setting `profile_complete: true` unconditionally without validation
2. Some members could bypass step validation and submit without all fields

**Fixes Applied:**
- Added proper `isProfileComplete` calculation to onboarding script (same logic as edit profile)
- Fixed 12 members whose `profile_complete` was incorrectly `false`
- Fixed 9 members who had `profile_complete: true` but no suburb selected

**Remaining Issue:** Intermittent bug in `member-edit-profile-supabase.js` where completion check fails despite all requirements being met. Needs browser console logging to diagnose. The check at lines 1009-1018 is correct but sometimes evaluates wrong.

## Automated Systems

### Data Consistency Check
**Edge Function:** `check-consistency`
**Schedule:** Weekly, Mondays 19:00 UTC (via pg_cron)

Compares member data across Memberstack, Supabase, and Webflow to identify:
- **Missing from Supabase:** Active Memberstack members not in database
- **Missing from Webflow:** Complete profiles not synced to CMS
- **Status Mismatches:** Subscription status differs between systems
- **Orphaned Records:** Records in Supabase/Webflow but not in Memberstack

**Manual trigger:** the function only accepts internal callers. Send the internal secret (see `_shared/auth.ts`), or run it from the database the way the cron job does.

---

## Credentials Location
- Supabase URL: `https://epszwomtxkpjegbjbixr.supabase.co`
- Edge functions deployed via `supabase functions deploy <name> --no-verify-jwt --project-ref epszwomtxkpjegbjbixr`
