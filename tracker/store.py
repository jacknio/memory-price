import json
import os
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path

from .analytics import change_over_days, memory_index

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = Path(os.environ.get("SILICON_DATA_DIR", ROOT / "data"))


def now_iso():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


@contextmanager
def database():
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DATA_DIR / "prices.sqlite3", timeout=30)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA foreign_keys=ON")
    try:
        with conn:
            yield conn
    finally:
        conn.close()


def initialize():
    with database() as db:
        db.executescript("""
        CREATE TABLE IF NOT EXISTS metrics (
            id TEXT PRIMARY KEY, source TEXT NOT NULL, name TEXT NOT NULL,
            category TEXT NOT NULL, unit TEXT NOT NULL, currency TEXT NOT NULL,
            basis TEXT NOT NULL, variant TEXT NOT NULL, source_url TEXT NOT NULL,
            stale_days INTEGER NOT NULL, first_seen TEXT NOT NULL, last_seen TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS snapshots (
            id INTEGER PRIMARY KEY, metric_id TEXT NOT NULL REFERENCES metrics(id),
            observed_at TEXT NOT NULL, published_at TEXT, quote_key TEXT NOT NULL,
            price REAL NOT NULL CHECK(price > 0), low REAL, high REAL,
            source_change REAL, change_period TEXT, raw_hash TEXT NOT NULL,
            UNIQUE(metric_id, quote_key)
        );
        CREATE INDEX IF NOT EXISTS idx_snapshots_time ON snapshots(metric_id, observed_at);
        CREATE TABLE IF NOT EXISTS runs (
            id INTEGER PRIMARY KEY, source TEXT NOT NULL, started_at TEXT NOT NULL,
            finished_at TEXT NOT NULL, status TEXT NOT NULL, rows_found INTEGER NOT NULL,
            rows_added INTEGER NOT NULL, message TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS research (
            id INTEGER PRIMARY KEY, company TEXT NOT NULL, period TEXT NOT NULL,
            metric TEXT NOT NULL, value REAL NOT NULL, source_url TEXT NOT NULL,
            note TEXT NOT NULL, created_at TEXT NOT NULL
        );
        """)


def save_quotes(source, quotes, observed_at, raw_hash):
    added = 0
    with database() as db:
        for q in quotes:
            last = db.execute("SELECT * FROM snapshots WHERE metric_id=? ORDER BY id DESC LIMIT 1", (q["id"],)).fetchone()
            if last and q["published_at"] and last["published_at"] and datetime.fromisoformat(q["published_at"]) < datetime.fromisoformat(last["published_at"]):
                # An old cached quote is not a successful re-observation of the current one.
                continue
            db.execute("""INSERT INTO metrics VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
                ON CONFLICT(id) DO UPDATE SET last_seen=excluded.last_seen,
                source_url=excluded.source_url, stale_days=excluded.stale_days""",
                (q["id"], source, q["name"], q["category"], q["unit"], q["currency"],
                 q["basis"], q["variant"], q["source_url"], q["stale_days"], observed_at, observed_at))
            # Published quotes deduplicate across collection days. Unversioned listings
            # are sampled daily, so an unchanged but re-observed listing is real data.
            version = q["published_at"] or observed_at[:10]
            key = json.dumps([version, q["price"], q["low"], q["high"], q["source_change"]])
            if last:
                last_version = last["published_at"] or last["observed_at"][:10]
                last_key = json.dumps([last_version, last["price"], last["low"], last["high"], last["source_change"]])
                if key == last_key:
                    continue
                if db.execute("SELECT 1 FROM snapshots WHERE metric_id=? AND quote_key=?", (q["id"], key)).fetchone():
                    # A correction can return to an earlier value within one source period.
                    key += ":revision:" + observed_at
            added += db.execute("""INSERT INTO snapshots
                (metric_id,observed_at,published_at,quote_key,price,low,high,source_change,change_period,raw_hash)
                VALUES (?,?,?,?,?,?,?,?,?,?) ON CONFLICT(metric_id,quote_key) DO NOTHING""", (q["id"], observed_at, q["published_at"], key,
                q["price"], q["low"], q["high"], q["source_change"], q["change_period"], raw_hash)).rowcount
        db.execute("INSERT INTO runs(source,started_at,finished_at,status,rows_found,rows_added,message) VALUES (?,?,?,?,?,?,?)",
                   (source, observed_at, now_iso(), "ok", len(quotes), added, f"读取 {len(quotes)} 个报价，新增 {added} 条记录"))
    return added


def save_failure(source, started_at, message):
    with database() as db:
        db.execute("INSERT INTO runs(source,started_at,finished_at,status,rows_found,rows_added,message) VALUES (?,?,?,?,0,0,?)",
                   (source, started_at, now_iso(), "error", message[:500]))


def dashboard():
    from .collectors import SOURCES
    with database() as db:
        metrics = [dict(r) for r in db.execute("SELECT * FROM metrics ORDER BY category,name,variant")]
        all_snapshots = [dict(r) for r in db.execute("SELECT * FROM snapshots ORDER BY observed_at,id")]
        runs = [dict(r) for r in db.execute("SELECT * FROM runs ORDER BY id DESC LIMIT 80")]
        source_latest = {r["source"]: dict(r) for r in db.execute("SELECT * FROM runs WHERE id IN (SELECT MAX(id) FROM runs GROUP BY source)")}
        successes = {r["source"]: r["finished_at"] for r in db.execute("SELECT source,MAX(finished_at) AS finished_at FROM runs WHERE status='ok' GROUP BY source")}
        research = [dict(r) for r in db.execute("SELECT * FROM research ORDER BY period DESC,id DESC")]
    grouped = {}
    for row in all_snapshots:
        row.pop("quote_key", None)
        grouped.setdefault(row["metric_id"], []).append(row)
    now = datetime.now(timezone.utc)
    for m in metrics:
        m["history"] = grouped.get(m["id"], [])
        m["latest"] = m["history"][-1] if m["history"] else None
        m["change_7d"] = change_over_days(m["history"], 7)
        m["change_30d"] = change_over_days(m["history"], 30)
        if m["latest"]:
            stamp = m["latest"]["published_at"] or m["last_seen"]
            m["stale"] = (now - datetime.fromisoformat(stamp)).total_seconds() > m["stale_days"] * 86400
        m["collection_stale"] = (now - datetime.fromisoformat(m["last_seen"])).total_seconds() > 86400
    sources = []
    for key, value in SOURCES.items():
        sources.append({"id": key, **value, "latest_run": source_latest.get(key),
                        "last_success": successes.get(key),
                        "metric_count": sum(m["source"] == key for m in metrics)})
    return {"metrics": metrics, "memory_index": memory_index(metrics, now), "sources": sources, "runs": runs, "research": research,
            "snapshot_count": len(all_snapshots), "first_observed_at": all_snapshots[0]["observed_at"] if all_snapshots else None,
            "generated_at": now_iso()}
