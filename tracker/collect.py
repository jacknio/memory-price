import fcntl
import gzip
import hashlib
import logging
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone

from .collectors import PARSERS, SOURCES
from .store import DATA_DIR, database, initialize, now_iso, save_failure, save_quotes

INTERVAL_SECONDS = 6 * 3600


def collect_source(source):
    start = now_iso()
    try:
        req = urllib.request.Request(SOURCES[source]["url"], headers={
            "User-Agent": "SiliconWatch/1.0 (personal research; 6-hour collection)",
            "Accept": "text/html", "Accept-Encoding": "identity"})
        with urllib.request.urlopen(req, timeout=35) as response:
            if "text/html" not in response.headers.get("Content-Type", ""):
                raise ValueError("来源没有返回 HTML 页面")
            raw = response.read(5_000_001)
            if len(raw) > 5_000_000:
                raise ValueError("来源页面过大")
        quotes = PARSERS[source](raw.decode("utf-8-sig"))
        digest = hashlib.sha256(raw).hexdigest()
        folder = DATA_DIR / "raw" / source
        folder.mkdir(parents=True, exist_ok=True)
        archive = folder / (digest + ".html.gz")
        if not archive.exists():
            temporary = archive.with_suffix(".gz.tmp")
            with gzip.open(temporary, "wb") as f:
                f.write(raw)
            temporary.replace(archive)
        added = save_quotes(source, quotes, start, digest)
        logging.info("%s: %d prices, %d new snapshots", source, len(quotes), added)
        return {"source": source, "status": "ok", "found": len(quotes), "added": added}
    except Exception as exc:
        message = f"{type(exc).__name__}: {exc}"
        save_failure(source, start, message)
        logging.warning("%s: %s", source, message)
        return {"source": source, "status": "error", "message": message}


def collect_all(force=False):
    initialize()
    with (DATA_DIR / "collect.lock").open("a") as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            return {"status": "busy", "results": []}
        now = datetime.now(timezone.utc)
        with database() as db:
            latest = {r["source"]: r["finished"] for r in db.execute("SELECT source,MAX(finished_at) AS finished FROM runs GROUP BY source")}
        # Even manual requests have a per-source 5-minute rate limit.
        cooldown = 300 if force else INTERVAL_SECONDS
        due = [s for s in SOURCES if s not in latest or (now - datetime.fromisoformat(latest[s])).total_seconds() >= cooldown]
        with ThreadPoolExecutor(max_workers=2) as pool:
            results = list(pool.map(collect_source, due))
        return {"status": "complete" if due else "cached", "results": results}


if __name__ == "__main__":
    import json
    import sys
    logging.basicConfig(level=logging.INFO)
    outcome = collect_all(force="--force" in sys.argv)
    print(json.dumps(outcome, ensure_ascii=False, indent=2))
    sys.exit(1 if any(r["status"] == "error" for r in outcome["results"]) else 0)
