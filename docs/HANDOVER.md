# MTNS MADE: handover guide

How the MTNS MADE website works, where everything lives, and how to change it safely. Written for whoever looks after the site next. Last updated 13 December 2026.

Read this first, then `CLAUDE.md` (working notes) and `ROADMAP.md` (planned work).

## 0. First day

1. **Get access** to each account in section 1. Ask the MTNS MADE team for invites. Never share logins.
2. **Install:**
   - git;
   - Node 20 (`npm ci`, for running or building the scripts locally);
   - the Supabase CLI, then set `SUPABASE_ACCESS_TOKEN` from your own Supabase account (or run `supabase login`) and run `supabase link --project-ref epszwomtxkpjegbjbixr`;
   - Python 3 (for the site checks).
3. **Create `cred.env`** in the repo root, with the key names in section 5. It's gitignored. Get the values from the account owners, never from chat or email history.
4. **Run the site checks once** (section 6) to make your own baseline before you change anything.

Webflow has a staging domain, `mtns-made.webflow.io`. In the Designer's publish dialog you can publish to that domain only, which lets you check a change before it goes to the custom domains.

## 1. The systems and what each one does

| System | What it does here | Account to transfer |
|---|---|---|
| **Webflow** | The website, its pages and templates, and the CMS (members, projects, events, directories, stories and so on). Site ID `64229aff3da29012f062753c`. Served on www.mtnsmade.com.au, mtnsmade.com.au, www.mtnsmade.com and mtnsmade.com. | Webflow workspace and site plan |
| **Memberstack** | Member logins, signup and the membership plans. It controls what logged-in members see through `data-ms-*` attributes on Webflow elements. | Memberstack app |
| **Stripe** | Billing for the membership plans. Memberstack creates the subscriptions in Stripe. | Stripe account |
| **Supabase** | The member database, file storage, and the "edge functions" (small server programs) that keep Memberstack, Supabase and Webflow in step. Project ref `epszwomtxkpjegbjbixr`. | Supabase organisation |
| **Google Workspace (Gmail API)** | Sends the site's emails (reminders, notifications, contact forms) through a service account. Code: `supabase/functions/_shared/gmail.ts`. | Google Workspace |
| **Mailchimp** | Newsletter lists. | Mailchimp account |
| **GitHub** (`mtnsmade/mtns-made`, public) | This repo. It holds the front-end scripts Webflow loads, the edge functions and the database migrations. | GitHub organisation |
| **GitHub Pages** | Serves the scripts in this repo to the live site (see section 4). Part of the GitHub account. | none |
| **Domain registrar and DNS** | The four domains above. | Registrar account |

## 2. How the pieces talk to each other

**Signup:** `/join/type` lists the plans. Each button goes to `/join/signup/2026?type=...&billing=...`, which runs `src/scripts/member-signup-2026.js`. Memberstack takes the payment through Stripe. Then:

1. Memberstack calls the `memberstack-webhook` edge function.
2. The webhook creates or updates the member in Supabase (`members` table).
3. The member is sent to `/profile/onboarding` (`member-onboarding-supabase.js`).
4. Once the profile is complete, `sync-to-webflow` creates or updates their Webflow CMS item. The item ID is stored in `members.webflow_id`.

**Member edits:** profile, portfolio, projects and events are edited on the `/profile/*` pages. The scripts there (`member-edit-profile-supabase.js`, `member-projects-supabase.js`, `member-events-supabase.js`) call edge functions, and the functions write to Supabase and Webflow.

**Cancellations and lapses:**
- Memberstack calls the webhook, which archives the member's Webflow item and projects, then calls `publish-site` (a full site publish).
- `lapsed-member-cleanup` runs daily as a safety net.

**Source of truth:** when the systems disagree, Memberstack is right (its Plan first, then its custom fields), then Supabase, then Webflow.

**Never change a Webflow collection or item ID by hand.** Supabase and the edge functions store them. Rebuilding or duplicating the Webflow site breaks every link between the systems.

## 3. Scheduled jobs (Supabase pg_cron, times in UTC)

| Job | When (UTC) | Function |
|---|---|---|
| daily-subscription-reconcile | 19:00 daily | `subscription-reconcile` |
| daily-lapsed-member-cleanup | 19:15 daily, does nothing before 5 January 2027 | `lapsed-member-cleanup` |
| daily-onboarding-reminder | 20:00 daily | `onboarding-reminder` |
| daily-abandoned-signup-reminder | 21:00 daily | `abandoned-signup-reminder` |
| daily-consistency-check (now weekly) | 19:00 Monday | `check-consistency` |
| weekly-member-visibility-stocktake | 19:30 Monday | `member-visibility-stocktake` |
| weekly-profile-reminder | 22:00 Sunday | `profile-reminder` |
| project-reminder-weekly | 23:00 Sunday | `project-reminder` |
| biweekly-support-report | 22:00 Tuesday and Thursday | `support-report` |

This table comes from the migrations in `supabase/migrations/`. The live list is in Supabase, under Database, Cron jobs. Check it there: a job can be changed without a migration.

## 4. How the live site gets its scripts (read this before changing any script)

Every live page loads our scripts from GitHub Pages: `https://mtnsmade.github.io/mtns-made/scripts/<name>.js`. Every push to `main` builds `src/scripts/` and publishes it (`.github/workflows/deploy.yml`). Browsers keep each file for 10 minutes.

- **`src/scripts/` is the only source.** The build output (`dist/`) isn't kept in git.
- **Never load our scripts from jsDelivr.** Its `@main` links are kept in visitors' browsers for 7 days, and links to a commit never update. All embeds were moved to GitHub Pages on 12 December 2026.
- **Two pages use a small loader, `router.js`:** `/join/signup/2026` (loads `member-signup-2026`) and `/profile/onboarding` (loads `member-onboarding-supabase`). Each page names its script in `window.pageScript`. On `.webflow.io` the loader looks for a local dev server (`npm run dev`), so these two pages only work fully on the live domain.
- **Two scripts are on every page** (Site settings, Custom code, Footer): `nav-2025.js` and `newsletter-subscribe.js`.
- **The main menu is built in Webflow:** component "Site navigation", placed inside "Header - 2024". Edit its links, text and styles on the canvas. `nav-2025.js` opens and closes the menus and fills in the member's name. One embed in the component holds the open states and the 1199, 575 and 374px breakpoints. The search boxes are plain forms on purpose: Webflow's own Form element adds a spam check field to the search address.

| Page | Script |
|---|---|
| Home | `page-loader.js` |
| `/directories/*` | `member-filter.js`, loaded by an embed at the top of the "Member directory (native)" block |
| `/members/*` | `contact-member-form.js` |
| `/opportunities/jobs` | `jobs-list.js`, loaded by the embed at the top of the "jobs_component" block |
| `/opportunities/list` | `member-opportunities-supabase.js` |
| `/profile/start` | `profile-checklist-supabase.js` |
| `/profile/edit-profile` | `member-edit-profile-supabase.js` |
| `/profile/edit-portfolio` | `member-projects-supabase.js` |
| `/profile/suggest-an-event` | `member-events-supabase.js` |
| `/profile/messages` | `member-messages.js` |
| `/profile/support` | `member-support-form.js` |
| `/admin/dashboard` | `admin-dashboard.js` |

**The ten directory pages are built in Webflow, not by a script (since 23 December 2026).** The buttons and member cards are normal Webflow lists on the Directories template, so they can be edited on the canvas. `member-filter.js` only shows, hides and counts the cards, and loads members past Webflow's limit of 100 in a list. `sync-to-webflow` fills the three member fields they rely on: Directories, Display name and Filter tags. The cards on `/directories/*` and `/directory/*` fade in on scroll. That script is in each template's page settings (footer code), because its licence doesn't allow it in a public repo.

**The jobs page is built in Webflow too.** The rows, filter buttons and pop-ups are in the "jobs_component" block, filled from the Jobs & Opportunities collection. A listing shows exactly when its Webflow item is published: approving a listing creates or updates the item, and a member's edit takes it off the page until it is approved again (`_shared/opportunity-webflow.ts`). Manage listings in the admin dashboard, not in the CMS, because the next approval overwrites changes made there. `jobs-list.js` runs the filter buttons and pop-ups, adds "Closing soon" in the last 14 days, and adds the contact email, which is kept out of the page's HTML. Closed listings stay on the page until someone removes them.

Checked against every live page on 13 December 2026; the directory pages again on 23 December. Before a database permission change, check the live HTML again: an old script version on one page can break. A stale embed broke all ten directory pages from 20 to 23 November 2026.

## 5. Making changes

**Edge functions** (`supabase/functions/<name>/index.ts`):

```bash
supabase functions deploy <name> --no-verify-jwt --project-ref epszwomtxkpjegbjbixr
```

This needs the Supabase CLI, logged in and linked (section 0). Shared code is in `supabase/functions/_shared/` and is bundled into each function at deploy time, so redeploy every function that imports a file you change. To list them:

```bash
grep -rl "_shared/memberstack" supabase/functions --include=index.ts
```

At 29 November 2026:

| Shared file | Functions to redeploy when it changes |
|---|---|
| `_shared/memberstack.ts` | admin-update-member, check-consistency, lapsed-member-cleanup, member-self, memberstack-webhook, query-members, reconcile-members, subscription-reconcile |
| `_shared/auth.ts` | admin-data, admin-tools, admin-update-member, lapsed-member-cleanup, manage-event, manage-opportunity, member-messages, member-self, publish-site, query-members, support-report |
| `_shared/opportunity-webflow.ts`, `_shared/member-items.ts` | manage-event, manage-opportunity, admin-tools |
| `_shared/gmail.ts` | 19 functions, including memberstack-webhook and sync-to-webflow (use the grep) |

`--no-verify-jwt` is needed because these functions check callers themselves (`_shared/auth.ts`: a member token, a staff login, or the internal secret), rather than through Supabase's own JWT check.

To confirm a deploy:
- The Supabase dashboard (Edge Functions, then the function) shows the new version and time.
- Its Logs tab shows the next calls without errors.
- For member-facing functions, do the action once as a test member, then check the next `check-consistency` report. Secrets are set in Supabase (Edge Functions, Secrets), never in code. They include `SUPABASE_SERVICE_ROLE_KEY`, `MEMBERSTACK_API_KEY`, `MEMBERSTACK_WEBHOOK_SECRET`, `WEBFLOW_API_TOKEN`, `MTNSMADE_NEW_API`, `GMAIL_SERVICE_ACCOUNT_JSON`, `INTERNAL_FN_SECRET`, `ADMIN_EMAIL` and `ANTHROPIC_API_KEY`.

**Database changes:** add a numbered file in `supabase/migrations/` and apply it. A table that the browser can read needs the right grants and row-level security. Check before you change any permission: an old script version may still read that table (see section 4).

**Front-end scripts:**
1. Edit the file in `src/scripts/`.
2. Push to `main`.
3. Wait for the "Build and Deploy to GitHub Pages" action to finish, then allow 10 minutes for browser caches. No Webflow publish is needed.

**Webflow pages and templates:**
- Make changes in the Designer.
- `publish-site` can publish the whole site at any moment, whenever a member is cancelled or deleted. Never leave a visible change half-done. Build new sections hidden or on a draft page, then swap them in and publish in one sitting.
- Never rename a class or ID that a script uses: `check.py --baseline` lists them, and fails if one disappears.

**Local credentials:** `cred.env` in the repo root (gitignored) holds the API keys used by the local scripts, by name only: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `WEBFLOW_API_TOKEN`, `WEBFLOW-NEW-API`, `SECRET_KEY` (the Memberstack admin key), `PUBLIC_KEY`, `STRIPE_RESTRICTED_KEY`, `MAILCHIMP_*` and `INTERNAL_FN_SECRET`. Rotate all of them when the handover is complete.

## 6. Checking that nothing broke

`scripts/site-checks/` has three scripts. Each one prints PASS or FAIL.

- **`crawl.py`** fetches every sitemap URL and page politely.
- **`check.py`** checks status codes, SEO fields, links, stale script pins and the class, ID and `data-ms-*` hooks the scripts rely on.
- **`visual.py`** takes screenshots of every page and template at 4 widths, and compares them.

`site-audit/` is gitignored, because the crawl data stays local. A new machine needs it set up once:

```bash
python3 -m venv site-audit/.venv && site-audit/.venv/bin/pip install beautifulsoup4 lxml playwright pillow && site-audit/.venv/bin/playwright install chromium
```

`site-audit/extra-paths.txt` lists the published static pages, one per line (for example `/about`). Sitemap URLs are added automatically. You can generate the list from the Webflow pages API or write it by hand.

**Before a change** (the crawl takes about an hour):

```bash
site-audit/.venv/bin/python -I scripts/site-checks/crawl.py --out site-audit/crawl-BEFORE --extra site-audit/extra-paths.txt
```

```bash
site-audit/.venv/bin/python -I scripts/site-checks/visual.py shoot site-audit/shots-BEFORE --crawl site-audit/crawl-BEFORE
```

**After the change,** run the same two commands with `AFTER` in place of `BEFORE`, then compare:

```bash
site-audit/.venv/bin/python -I scripts/site-checks/check.py site-audit/crawl-AFTER --baseline site-audit/crawl-BEFORE --allow site-audit/baseline-allow.tsv
```

```bash
site-audit/.venv/bin/python -I scripts/site-checks/visual.py compare site-audit/shots-BEFORE site-audit/shots-AFTER --allow site-audit/visual-allow.txt
```

**The allow files** hold the noise you've already seen, so only new problems fail:
- `baseline-allow.tsv`: problems that existed before, one `path<TAB>check` per line.
- `visual-allow.txt`: pages whose JavaScript content changes between runs (directories, galleries).

Both are optional.

**Webflow changes affect every page that uses them.** A class, component or template edit changes every page that uses that class or component, not just the one you're looking at. The visual check covers one page per template and every static page, so it catches this.

## 6a. Rolling back

- **Webflow:** Site settings, Backups. Restoring a backup also rolls back CMS content edited since then, including member changes the sync made. So for a small mistake, it's usually better to undo the change by hand and republish. Keep the old section hidden, not deleted, until the new one has been live for a while, and the undo becomes a one-click swap.
- **Scripts:** revert the commit and push.
- **Edge functions:** redeploy the previous version from git (`git checkout <commit> -- supabase/functions/<name>`, then deploy).

After a change to anything a member uses, also watch these for a week:
- the weekly `check-consistency` report;
- the edge function error logs;
- new signups in Memberstack.

## 7. Known issues

See `ROADMAP.md` and the Known Issues section of `CLAUDE.md`. Fix or note these before handover:

- `publish-site` works (fixed June to July 2026; a cancellation on 20 November 2026 removed the member's pages within seconds). To see when the site was last published, check each custom domain's publish time, or the timestamp in the live HTML. Webflow's site-level `lastPublished` doesn't move for custom-domain publishes. Callers don't wait for `publish-site`, and it returns 200 even if Webflow refuses, so confirm on the live site.
