"""Polite full crawl of the live MTNS MADE site.

Fetches every URL in the sitemap plus any extra paths given, honours robots.txt,
waits between requests, and saves one JSON record per URL plus the gzipped HTML.
The records are what check.py, visual.py and evidence.py read, so run this
before and after every change.

Usage (site-audit/.venv has bs4 and lxml; see docs/HANDOVER.md section 6):
  site-audit/.venv/bin/python -I scripts/site-checks/crawl.py \
      --out site-audit/crawl-YYYYMMDD [--extra extra-paths.txt] [--delay 1.0] [--limit N]
"""
import argparse, gzip, hashlib, json, re, sys, time, urllib.parse, urllib.request, urllib.robotparser
from collections import Counter
from pathlib import Path
from bs4 import BeautifulSoup

BASE = "https://www.mtnsmade.com.au"
UA = "Mozilla/5.0 (compatible; RacketAudit/1.0; site maintenance crawl)"


def fetch(url, timeout=30):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    t = time.time()
    try:
        r = urllib.request.urlopen(req, timeout=timeout)
        body = r.read()
        return r.status, r.geturl(), body, time.time() - t
    except urllib.error.HTTPError as e:
        return e.code, url, e.read() if e.fp else b"", time.time() - t
    except Exception as e:  # network error: record it, keep crawling
        return f"error: {e}", url, b"", time.time() - t


def record(url, status, final, body, secs):
    rec = {"url": url, "path": urllib.parse.urlparse(url).path or "/", "status": status,
           "final_url": final, "redirected": final.rstrip("/") != url.rstrip("/"),
           "bytes": len(body), "secs": round(secs, 2)}
    if not body or not isinstance(status, int) or status >= 400:
        return rec
    html = body.decode("utf-8", "ignore")
    s = BeautifulSoup(html, "lxml")
    meta = lambda **kw: (s.find("meta", attrs=kw) or {}).get("content")
    canon = s.find("link", rel="canonical")
    ld = []
    for tag in s.find_all("script", type="application/ld+json"):
        try:
            j = json.loads(tag.string or "")
            for item in (j if isinstance(j, list) else [j]):
                ld.append(item.get("@type") if isinstance(item, dict) else None)
        except Exception:
            ld.append("INVALID")
    html_tag = s.find("html") or {}
    classes = Counter(c for el in s.find_all(class_=True) for c in el.get("class", []))
    ms = sorted({f"{k}={v}" if k in ("data-ms-content", "data-ms-form", "data-ms-action", "data-ms-member") else k
                 for el in s.find_all(True) for k, v in el.attrs.items() if k.startswith("data-ms-")})
    links = sorted({a["href"].split("#")[0].split("?")[0] for a in s.find_all("a", href=True)
                    if a["href"].startswith("/") and not a["href"].startswith("//")})
    rec.update({
        "title": s.title.get_text(strip=True) if s.title else None,
        "meta_description": meta(name="description"),
        "meta_robots": meta(name="robots"),
        "canonical": canon.get("href") if canon else None,
        "h1": [h.get_text(" ", strip=True) for h in s.find_all("h1")],
        "has_main": bool(s.find("main")),
        "jsonld_types": ld,
        "wf_page": html_tag.get("data-wf-page"),
        "wf_item": html_tag.get("data-wf-item-slug"),
        "scripts": [t["src"] for t in s.find_all("script", src=True)],
        "stylesheets": [t["href"] for t in s.find_all("link", rel="stylesheet", href=True)],
        "links": links,
        "ids": sorted({el["id"] for el in s.find_all(id=True)}),
        "classes": dict(classes),
        "data_ms": ms,
        "text_hash": hashlib.sha1(s.get_text(" ", strip=True).encode()).hexdigest()[:12],
    })
    return rec


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    ap.add_argument("--extra", help="file with extra paths, one per line")
    ap.add_argument("--delay", type=float, default=1.0)
    ap.add_argument("--limit", type=int)
    a = ap.parse_args()
    out = Path(a.out); (out / "html").mkdir(parents=True, exist_ok=True)

    rp = urllib.robotparser.RobotFileParser(BASE + "/robots.txt"); rp.read()
    _, _, sm, _ = fetch(BASE + "/sitemap.xml")
    (out / "sitemap.xml").write_bytes(sm)
    urls = re.findall(r"<loc>([^<]+)</loc>", sm.decode())
    if a.extra:
        urls += [BASE + p.strip() for p in open(a.extra) if p.strip() and not p.startswith("#")]
    urls = list(dict.fromkeys(u.rstrip("/") or BASE for u in urls))
    skipped = [u for u in urls if not rp.can_fetch(UA, u)]
    urls = [u for u in urls if rp.can_fetch(UA, u)][: a.limit]
    print(f"{len(urls)} URLs to fetch, {len(skipped)} skipped by robots.txt", flush=True)

    with open(out / "records.jsonl", "w") as f:
        for i, u in enumerate(urls, 1):
            status, final, body, secs = fetch(u)
            rec = record(u, status, final, body, secs)
            f.write(json.dumps(rec) + "\n"); f.flush()
            if body:
                name = hashlib.sha1(u.encode()).hexdigest()[:16]
                (out / "html" / f"{name}.html.gz").write_bytes(gzip.compress(body))
            if i % 50 == 0:
                print(f"{i}/{len(urls)}", flush=True)
            time.sleep(a.delay)
    json.dump({"base": BASE, "fetched": len(urls), "robots_skipped": skipped,
               "finished": time.strftime("%Y-%m-%dT%H:%M:%S%z")}, open(out / "meta.json", "w"), indent=1)
    print("done", flush=True)


if __name__ == "__main__":
    sys.exit(main())
