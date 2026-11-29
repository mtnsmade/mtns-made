"""PASS/FAIL checks over a crawl made by crawl.py.

  python3 -I scripts/site-checks/check.py site-audit/crawl-NEW [--baseline site-audit/crawl-OLD]

Without --baseline it runs the standalone checks:
  status    every sitemap URL returns 200 without redirecting
  seo       title, meta description and a self canonical on every indexable page
  links     no internal link points at a page that 404s or redirects to /join/type or /
  scripts   every pinned jsDelivr mtns-made script matches origin/main (catches stale pins)

With --baseline it also runs the regression checks, page by page:
  seo-diff  title, description, canonical, robots, h1, JSON-LD types and status are unchanged
  hooks     every class, ID and data-ms-* attribute that the repo's scripts use, and that was on
            the page before, is still on it (the JS contract)

Exit code 0 when everything passes, 1 otherwise. Allowed differences can be listed one per line
(url<TAB>check) in a file passed with --allow.
"""
import argparse, json, re, subprocess, sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
SEO_FIELDS = ["status", "title", "meta_description", "canonical", "meta_robots", "h1", "jsonld_types"]


def load(crawl):
    return {r["path"]: r for r in map(json.loads, open(Path(crawl) / "records.jsonl"))}


def sitemap_paths(crawl):
    xml = (Path(crawl) / "sitemap.xml").read_text()
    return {re.sub(r"^https://www\.mtnsmade\.com\.au", "", u).rstrip("/") or "/" for u in re.findall(r"<loc>([^<]+)</loc>", xml)}


def script_hooks():
    """Class names, IDs and data-ms attributes the repo's front-end scripts look for."""
    classes, ids, attrs = set(), set(), set()
    for f in list((REPO / "src" / "scripts").glob("*.js")):
        js = f.read_text(errors="ignore")
        ids |= set(re.findall(r"getElementById\(\s*['\"`]([\w-]+)['\"`]", js))
        for sel in re.findall(r"querySelector(?:All)?\(\s*['\"`]([^'\"`]+)['\"`]", js) + \
                   re.findall(r"getElementsByClassName\(\s*['\"`]([\w-]+)['\"`]", js):
            classes |= set(re.findall(r"\.([A-Za-z_][\w-]*)", sel)) | ({sel} if re.fullmatch(r"[\w-]+", sel) else set())
            ids |= set(re.findall(r"#([A-Za-z_][\w-]*)", sel))
            attrs |= set(re.findall(r"\[(data-ms-[\w:-]+)", sel))
    return classes, ids, attrs


def hooks_on(rec, hooks):
    classes, ids, attrs = hooks
    present = {f".{c}" for c in rec.get("classes", {}) if c in classes}
    present |= {f"#{i}" for i in rec.get("ids", []) if i in ids}
    present |= set(rec.get("data_ms", []))  # every Memberstack attribute matters, with its value where crawl.py keeps one
    return present


def resolve_uncrawled(crawl, recs):
    """Fetch, once, each internal link target the crawl didn't visit. Cached in the crawl folder."""
    import time, urllib.request, urllib.robotparser
    cache_file = Path(crawl) / "link-targets.json"
    cache = json.load(open(cache_file)) if cache_file.exists() else {}
    wanted = {l.rstrip("/") or "/" for r in recs.values() for l in r.get("links", [])} - set(recs) - set(cache)
    if wanted:
        base, ua = "https://www.mtnsmade.com.au", "Mozilla/5.0 (compatible; RacketAudit/1.0; link check)"
        rp = urllib.robotparser.RobotFileParser(base + "/robots.txt"); rp.read()
        for l in sorted(wanted):
            if not rp.can_fetch(ua, base + l):
                cache[l] = ["robots", False]; continue
            try:
                r = urllib.request.urlopen(urllib.request.Request(base + l, headers={"User-Agent": ua}), timeout=30)
                cache[l] = [r.status, r.geturl().rstrip("/") != (base + l).rstrip("/")]
            except urllib.error.HTTPError as e:
                cache[l] = [e.code, False]
            except Exception as e:
                cache[l] = [f"error: {e}", False]
            time.sleep(1)
        json.dump(cache, open(cache_file, "w"), indent=1)
    return {k: tuple(v) for k, v in cache.items()}


def check_scripts(recs):
    problems = []
    pins = {}
    for r in recs.values():
        for src in r.get("scripts", []):
            m = re.search(r"cdn\.jsdelivr\.net/gh/mtnsmade/mtns-made@([^/]+)/(.+?)(?:\?|$)", src)
            if m and m.group(1) not in ("main", "latest"):
                pins.setdefault((m.group(1), m.group(2)), set()).add(r["path"])
    for (ref, path), pages in sorted(pins.items()):
        p = re.sub(r"\.min\.js$", ".js", path)
        diff = subprocess.run(["git", "-C", str(REPO), "diff", "--quiet", ref, "origin/main", "--", p],
                              capture_output=True)
        if diff.returncode == 1:
            problems.append(f"{path}@{ref} is behind origin/main, on {len(pages)} page(s), e.g. {sorted(pages)[0]}")
        elif diff.returncode > 1:
            problems.append(f"{path}@{ref}: can't compare (unknown commit or path), on {len(pages)} page(s)")
    return problems, pins


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("crawl")
    ap.add_argument("--baseline")
    ap.add_argument("--allow")
    a = ap.parse_args()
    recs = load(a.crawl)
    allow = set()
    if a.allow:
        allow = {tuple(l.rstrip("\n").split("\t")[:2]) for l in open(a.allow) if "\t" in l}
    results = {}

    def report(name, problems):
        problems = [p for p in problems if (p.split(" ")[0], name) not in allow]
        results[name] = problems

    sm = sitemap_paths(a.crawl)
    report("status", [f"{p} status {recs[p]['status']}{' redirected to ' + recs[p]['final_url'] if recs[p].get('redirected') else ''}"
                      for p in sorted(sm) if p in recs and (recs[p]["status"] != 200 or recs[p].get("redirected"))])

    seo = []
    for p, r in sorted(recs.items()):
        if r.get("status") != 200 or "noindex" in (r.get("meta_robots") or ""):
            continue
        if not r.get("title"): seo.append(f"{p} has no title")
        if not r.get("meta_description"): seo.append(f"{p} has no meta description")
        canon = (r.get("canonical") or "").replace("https://www.mtnsmade.com.au", "").rstrip("/") or "/"
        if not r.get("canonical"): seo.append(f"{p} has no canonical")
        elif p in sm and canon != p: seo.append(f"{p} canonical points at {canon}")
    report("seo", seo)

    targets = {p: (r.get("status"), r.get("redirected")) for p, r in recs.items()}
    targets.update(resolve_uncrawled(a.crawl, recs))
    linked_from = {}
    for p, r in recs.items():
        for l in r.get("links", []):
            linked_from.setdefault(l.rstrip("/") or "/", set()).add(p)
    links = []
    for l, srcs in sorted(linked_from.items()):
        status, redirected = targets.get(l, (None, False))
        if status == "robots":
            continue  # disallowed for crawlers (checkout, profile): can't be checked from outside
        if status != 200 or redirected:
            what = "redirects" if status == 200 else f"status {status}"
            links.append(f"{l} {what}, linked from {len(srcs)} page(s), e.g. {sorted(srcs)[0]}")
    report("links", links)

    script_problems, pins = check_scripts(recs)
    report("scripts", script_problems)

    if a.baseline:
        base = load(a.baseline)
        hooks = script_hooks()
        diffs, missing = [], []
        for p, b in sorted(base.items()):
            r = recs.get(p)
            if r is None:
                diffs.append(f"{p} missing from the new crawl"); continue
            for f in SEO_FIELDS:
                if b.get(f) != r.get(f):
                    diffs.append(f"{p} {f}: {b.get(f)!r} -> {r.get(f)!r}")
            gone = hooks_on(b, hooks) - hooks_on(r, hooks)
            if gone:
                missing.append(f"{p} lost {', '.join(sorted(gone))}")
        report("seo-diff", diffs)
        report("hooks", missing)

    failed = 0
    for name, problems in results.items():
        print(f"{'PASS' if not problems else 'FAIL'}  {name}" + (f"  ({len(problems)})" if problems else ""))
        for line in problems[:15]:
            print(f"      {line}")
        if len(problems) > 15:
            print(f"      ... and {len(problems) - 15} more (see check-report.json)")
        failed += bool(problems)
    json.dump({"crawl": a.crawl, "baseline": a.baseline, "results": results,
               "pinned_scripts": {f"{k[1]}@{k[0]}": sorted(v) for k, v in pins.items()}},
              open(Path(a.crawl) / "check-report.json", "w"), indent=1)
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
