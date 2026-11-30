"""Evidence for the Webflow clean-up: which pages and classes are dead, by rule rather than by name.

  site-audit/.venv/bin/python -I scripts/site-checks/evidence.py site-audit/crawl-YYYYMMDD

Inputs (all in site-audit/):
  webflow-pages.json         Webflow pages API dump (static pages, templates, drafts)
  traffic/traffic-by-path.json  GA4 views and Search Console clicks per path, 16 months
  <crawl>/records.jsonl      the crawl, for inbound links and class use
Outputs: <crawl>/pages-evidence.csv and <crawl>/classes-evidence.csv, plus a summary.

Rules
  Page DEAD      at most 2 GA4 views in 16 months, AND no inbound link from any crawled page,
                 AND not a system or Memberstack page (KEEP list below), AND not a CMS template.
  Page REVIEW    fails only one of the DEAD conditions (for example a draft that still gets links).
  Class UNUSED   in the published CSS, on no crawled page, and not named in src/scripts.
                 Member-only pages are not crawled, so check UNUSED classes against /profile/*
                 in the Designer before removing them.
"""
import csv, json, re, sys, urllib.request
from collections import Counter, defaultdict
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
AUDIT = REPO / "site-audit"
KEEP = re.compile(r"^/(401|404|tools/|profile/|admin/|join/(type|signup/2026)|checkout|paypal-checkout|order-confirmation|search)")


def main(crawl):
    crawl = Path(crawl)
    recs = [json.loads(l) for l in open(crawl / "records.jsonl")]
    pages = json.load(open(AUDIT / "webflow-pages.json"))
    traffic = json.load(open(AUDIT / "traffic" / "traffic-by-path.json"))
    views, gsc = Counter(traffic["ga4_views"]), traffic["gsc"]
    sitemap = set(re.sub(r"^https://www\.mtnsmade\.com\.au", "", u).rstrip("/") or "/"
                  for u in re.findall(r"<loc>([^<]+)</loc>", (crawl / "sitemap.xml").read_text()))

    inbound = defaultdict(set)
    for r in recs:
        for l in r.get("links", []):
            inbound[l.rstrip("/") or "/"].add(r["path"])

    rows = []
    for p in pages:
        if p.get("collectionId"):
            continue  # CMS templates live or die with their collection, not here
        path = p["publishedPath"]
        v = views.get(path, 0)
        links = sorted(src for src in inbound.get(path, set()) if src != path)
        kept = bool(KEEP.match(path))
        conds = {"low_traffic": v <= 2, "no_inbound_links": not links, "not_system": not kept}
        verdict = "DEAD" if all(conds.values()) else "REVIEW" if sum(conds.values()) == 2 and not kept else "KEEP"
        rows.append({"path": path, "title": p["title"], "draft": p["draft"], "in_sitemap": path in sitemap,
                     "ga4_views_16m": v, "gsc_clicks_16m": gsc.get(path, {}).get("clicks", 0),
                     "inbound_links": len(links), "linked_from": " ".join(links[:5]),
                     "last_edited": p["lastUpdated"][:10], "verdict": verdict})
    rows.sort(key=lambda r: ({"DEAD": 0, "REVIEW": 1, "KEEP": 2}[r["verdict"]], r["path"]))
    with open(crawl / "pages-evidence.csv", "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0])); w.writeheader(); w.writerows(rows)

    # Classes: published CSS vs what the crawl actually uses
    css_url = next(s for r in recs for s in r.get("stylesheets", []) if "website-files.com" in s)
    css = urllib.request.urlopen(urllib.request.Request(css_url, headers={"User-Agent": "Mozilla/5.0 (compatible; RacketAudit/1.0)"})).read().decode("utf-8", "ignore")
    defined = set(re.findall(r"\.(-?[_a-zA-Z][\w-]*)", re.sub(r"\{[^}]*\}", "{}", css)))
    used = Counter()
    for r in recs:
        used.update(r.get("classes", {}).keys())
    js = " ".join(f.read_text(errors="ignore") for f in (REPO / "src" / "scripts").glob("*.js"))
    crows = []
    for c in sorted(defined):
        in_js = bool(re.search(rf"(?<![\w-]){re.escape(c)}(?![\w-])", js))
        verdict = "UNUSED" if not used[c] and not in_js and not c.startswith("w-") else "USED"
        crows.append({"class": c, "pages_using": used[c], "named_in_scripts": in_js, "verdict": verdict})
    with open(crawl / "classes-evidence.csv", "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(crows[0])); w.writeheader(); w.writerows(crows)

    vc = Counter(r["verdict"] for r in rows)
    cc = Counter(r["verdict"] for r in crows)
    print(f"Pages: {dict(vc)}   Classes in CSS: {len(crows)}, {dict(cc)}   CSS {len(css)//1024} KB")
    for r in rows:
        if r["verdict"] != "KEEP":
            print(f"  {r['verdict']:6} {'draft' if r['draft'] else 'live ':5} views={r['ga4_views_16m']:<4} links={r['inbound_links']:<3} {r['path']}")


if __name__ == "__main__":
    main(sys.argv[1])
