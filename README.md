# MTNS MADE

Code behind [mtnsmade.com.au](https://www.mtnsmade.com.au), the Blue Mountains creative community site. The site itself is built in Webflow. This repo holds what runs alongside it.

**Start with [docs/HANDOVER.md](docs/HANDOVER.md).** It explains how the systems fit together and how to change things safely.

| Folder | What it holds |
|---|---|
| `src/scripts/` | Browser scripts the Webflow pages load |
| `supabase/functions/` | Edge functions that keep Memberstack, Supabase and Webflow in step |
| `supabase/migrations/` | Database changes, in order |
| `supabase/scripts/` | Membership pricing change tools (`track2-*`) |
| `scripts/site-checks/` | Checks to run before and after a site change |
| `scripts/` | Other maintenance tools |
| `docs/` | Handover guide and planning notes |

## Working on the browser scripts

```bash
npm ci
npm run dev     # local server on port 3000
npm run build   # test build into dist/ (not kept in git)
```

Every push to `main` builds the scripts and publishes them to GitHub Pages, so **a push to `main` changes the live site**.

This repo is public. Never commit keys, member details or security notes.
