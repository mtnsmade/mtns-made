"""Visual regression: screenshots of one page per Webflow page/template at 4 widths, and a pixel diff.

Needs Playwright and Pillow (site-audit/.venv has both):
  site-audit/.venv/bin/python -I scripts/site-checks/visual.py shoot site-audit/shots-NEW --crawl site-audit/crawl-NEW
  site-audit/.venv/bin/python -I scripts/site-checks/visual.py compare site-audit/shots-OLD site-audit/shots-NEW

shoot picks one URL for each distinct data-wf-page in the crawl (every static page, and the first
item of every CMS template), so a change to any template shows up. compare prints PASS or FAIL per
screenshot and writes a red-highlighted diff image for each failure. A screenshot fails when more
than --threshold percent of its pixels change, or its height changes.

Pages that load content with JavaScript (directories, member counts, galleries) can differ between
runs on their own. Run shoot twice on an unchanged site to see that noise, then pass those pages
in --allow.
"""
import argparse, json, sys, time
from pathlib import Path

WIDTHS = {"desktop": 1440, "laptop": 992, "tablet": 768, "mobile": 375}
FREEZE = "*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}"


def pick(crawl):
    seen, pages = set(), []
    for r in map(json.loads, open(Path(crawl) / "records.jsonl")):
        key = r.get("wf_page")
        if r.get("status") == 200 and key and key not in seen:
            seen.add(key); pages.append(r["url"])
    return pages


def shoot(out, crawl, limit):
    from playwright.sync_api import sync_playwright
    out = Path(out); out.mkdir(parents=True, exist_ok=True)
    urls = pick(crawl)[:limit]
    print(f"{len(urls)} pages x {len(WIDTHS)} widths", flush=True)
    with sync_playwright() as p:
        b = p.chromium.launch()
        for i, url in enumerate(urls, 1):
            slug = url.split("mtnsmade.com.au", 1)[1].strip("/").replace("/", "__") or "home"
            for name, w in WIDTHS.items():
                ctx = b.new_context(viewport={"width": w, "height": 900}, user_agent="Mozilla/5.0 (compatible; RacketAudit/1.0; visual check)")
                pg = ctx.new_page()
                try:
                    # "networkidle" never arrives here (analytics and Memberstack keep polling),
                    # so wait for load, then give the page scripts a few seconds to render.
                    pg.goto(url, wait_until="load", timeout=45000)
                    pg.add_style_tag(content=FREEZE)
                    pg.wait_for_timeout(3000)
                    pg.screenshot(path=str(out / f"{slug}--{name}.png"), full_page=True)
                except Exception as e:
                    print(f"  failed {url} {name}: {e}", flush=True)
                ctx.close()
            print(f"{i}/{len(urls)} {url}", flush=True)
            time.sleep(1)
        b.close()


def compare(old, new, threshold, allow):
    from PIL import Image, ImageChops
    old, new = Path(old), Path(new)
    allowed = set(open(allow).read().split()) if allow else set()
    fails = 0
    for o in sorted(old.glob("*.png")):
        n = new / o.name
        name = o.stem
        if not n.exists():
            print(f"FAIL  {name}  missing in new run"); fails += 1; continue
        a, b = Image.open(o).convert("RGB"), Image.open(n).convert("RGB")
        if a.size != b.size:
            ok = name.split("--")[0] in allowed
            print(f"{'ALLOW' if ok else 'FAIL'}  {name}  size {a.size} -> {b.size}"); fails += not ok; continue
        diff = ImageChops.difference(a, b).convert("L").point(lambda v: 255 if v > 24 else 0)
        pct = 100 * sum(diff.histogram()[255:]) / (a.size[0] * a.size[1])
        if pct > threshold:
            ok = name.split("--")[0] in allowed
            Image.composite(Image.new("RGB", b.size, (255, 0, 0)), b, diff).save(new / f"{name}--DIFF.png")
            print(f"{'ALLOW' if ok else 'FAIL'}  {name}  {pct:.2f}% of pixels changed"); fails += not ok
    print("PASS  visual" if not fails else f"FAIL  visual  ({fails})")
    return 1 if fails else 0


def main():
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("shoot"); s.add_argument("out"); s.add_argument("--crawl", required=True); s.add_argument("--limit", type=int)
    c = sub.add_parser("compare"); c.add_argument("old"); c.add_argument("new")
    c.add_argument("--threshold", type=float, default=0.5); c.add_argument("--allow", help="file of page slugs to report but not fail")
    a = ap.parse_args()
    if a.cmd == "shoot":
        return shoot(a.out, a.crawl, a.limit)
    return compare(a.old, a.new, a.threshold, a.allow)


if __name__ == "__main__":
    sys.exit(main())
