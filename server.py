#!/usr/bin/env python3
"""Local dashboard and persistent six-hour collector. No frontend build needed."""
import argparse
import csv
import io
import json
import logging
import math
import os
import re
import threading
from datetime import datetime, timedelta
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs

from tracker.collect import INTERVAL_SECONDS, collect_all
from tracker.store import ROOT, dashboard, database, initialize, now_iso

PUBLIC_MODE = os.environ.get("SILICON_PUBLIC", "0") == "1"
STOP = threading.Event()
COLLECTING = threading.Lock()


def run_collection(force=False, lock_acquired=False):
    if not lock_acquired and not COLLECTING.acquire(blocking=False):
        return {"status": "busy", "results": []}
    try:
        return collect_all(force=force)
    finally:
        COLLECTING.release()


def csv_label(value, english):
    if not english:
        return value
    if value == "现货均价":
        return "Spot average"
    if value == "按需挂牌价（税前）":
        return "On-demand list price (pre-tax)"
    return re.sub(r"(\d+) GPU 实例", r"\1 GPU instance", value)


def scheduler():
    while not STOP.is_set():
        try:
            run_collection()
        except Exception:
            logging.exception("Collector error; retrying in one minute")
        STOP.wait(60)


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT / "static"), **kwargs)

    def end_headers(self):
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "same-origin")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Security-Policy", "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'")
        super().end_headers()

    def send_json(self, value, status=200):
        content = json.dumps(value, ensure_ascii=False, allow_nan=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(content)))
        self.end_headers()
        self.wfile.write(content)

    def do_GET(self):
        if not PUBLIC_MODE and urlparse("http://" + self.headers.get("Host", "")).hostname not in ("localhost", "127.0.0.1"):
            return self.send_json({"error": "仅允许本机访问"}, 403)
        parsed = urlparse(self.path)
        if parsed.path == "/api/health":
            return self.send_json({"status": "ok"})
        if parsed.path == "/api/dashboard":
            data = dashboard()
            data["read_only"] = PUBLIC_MODE
            latest = [s["latest_run"]["finished_at"] for s in data["sources"] if s["latest_run"]]
            data["collector"] = {"running": COLLECTING.locked(), "enabled": self.server.collector_enabled,
                                 "interval_hours": 6, "next_at": min((datetime.fromisoformat(x) + timedelta(seconds=INTERVAL_SECONDS)).isoformat() for x in latest) if latest else None}
            return self.send_json(data)
        if parsed.path == "/api/export":
            query = parse_qs(parsed.query)
            selected = query.get("metric", [None])[0]
            english = query.get("lang", ["zh"])[0] == "en"
            data = dashboard()
            out = io.StringIO()
            writer = csv.writer(out)
            if query.get("index") == ["memory"]:
                index = data["memory_index"]
                writer.writerow(["index_id", "observed_at", "published_at", "index_value", "base_observed_at", "base_value", "weights"])
                for p in index["history"]:
                    writer.writerow([index["id"], p["observed_at"], p["published_at"], p["value"], index["base_at"], 100,
                                     "; ".join(f'{csv_label(m["name"], english)}: {m["weight"]}' for m in index["members"])])
                return self.send_csv(out, "silicon-watch-memory-index-en.csv" if english else "silicon-watch-memory-index.csv", "en" if english else "zh-CN")
            writer.writerow(["metric_id", "name", "category", "variant", "currency", "unit", "basis", "observed_at", "published_at", "price", "low", "high", "source_change_pct", "change_period", "source_url", "raw_sha256"])
            for m in data["metrics"]:
                if selected and m["id"] != selected:
                    continue
                for p in m["history"]:
                    writer.writerow([m["id"], csv_label(m["name"], english), m["category"], csv_label(m["variant"], english), m["currency"], m["unit"], csv_label(m["basis"], english), p["observed_at"], p["published_at"], p["price"], p["low"], p["high"], p["source_change"], p["change_period"], m["source_url"], p["raw_hash"]])
            return self.send_csv(out, "silicon-watch-prices-en.csv" if english else "silicon-watch-prices.csv", "en" if english else "zh-CN")
        if parsed.path.startswith("/api/"):
            return self.send_json({"error": "接口不存在"}, 404)
        return super().do_GET()

    def send_csv(self, out, filename, language="zh-CN"):
        content = ("\ufeff" + out.getvalue()).encode()
        self.send_response(200)
        self.send_header("Content-Type", "text/csv; charset=utf-8")
        self.send_header("Content-Language", language)
        self.send_header("Content-Disposition", f'attachment; filename="{filename}"')
        self.send_header("Content-Length", str(len(content)))
        self.end_headers()
        self.wfile.write(content)

    def do_POST(self):
        # Public deployments expose reads and exports, never anonymous writes.
        if PUBLIC_MODE:
            return self.send_json({"error": "公开看板仅支持查看和下载"}, 403)
        # Local mode rejects cross-origin writes from arbitrary websites.
        if not PUBLIC_MODE and urlparse("http://" + self.headers.get("Host", "")).hostname not in ("localhost", "127.0.0.1"):
            return self.send_json({"error": "仅允许本机访问"}, 403)
        origin = self.headers.get("Origin")
        if origin and origin != "http://" + self.headers.get("Host", ""):
            return self.send_json({"error": "不允许跨来源写入"}, 403)
        if self.headers.get("Content-Type", "").split(";")[0] != "application/json":
            return self.send_json({"error": "需要 application/json"}, 415)
        if self.path == "/api/collect":
            if not COLLECTING.acquire(blocking=False):
                return self.send_json({"status": "busy"})
            try:
                threading.Thread(target=run_collection, kwargs={"force": True, "lock_acquired": True}, daemon=True).start()
            except Exception:
                COLLECTING.release()
                raise
            return self.send_json({"status": "started"}, 202)
        if self.path == "/api/research":
            try:
                size = int(self.headers.get("Content-Length", "0"))
                if not 0 < size < 8192:
                    raise ValueError("记录过长或为空")
                data = json.loads(self.rfile.read(size))
                if not isinstance(data, dict):
                    raise ValueError("记录必须是对象")
                fields = [str(data.get(k, "")).strip() for k in ("company", "period", "metric", "source_url", "note")]
                company, period, metric, url, note = fields
                if company not in ("Micron", "SK hynix", "Samsung"):
                    raise ValueError("请选择公司")
                if not re.fullmatch(r"(?:FY)?20\d\d Q[1-4]", period):
                    raise ValueError("季度格式为 2026 Q3 或 FY2026 Q4")
                if metric not in ("DRAM bit 出货量 QoQ", "NAND bit 出货量 QoQ", "DRAM ASP QoQ", "NAND ASP QoQ"):
                    raise ValueError("不支持的指标")
                value = float(data.get("value"))
                if not math.isfinite(value) or not -100 <= value <= 10000:
                    raise ValueError("请输入有效百分比")
                if urlparse(url).scheme != "https" or not urlparse(url).netloc or len(url) > 1000 or len(note) > 1000:
                    raise ValueError("请输入 HTTPS 来源链接；备注最多 1000 字")
                with database() as db:
                    cur = db.execute("INSERT INTO research(company,period,metric,value,source_url,note,created_at) VALUES(?,?,?,?,?,?,?)",
                                     (company, period, metric, value, url, note, now_iso()))
                return self.send_json({"id": cur.lastrowid}, 201)
            except (ValueError, TypeError, json.JSONDecodeError) as exc:
                return self.send_json({"error": str(exc)}, 400)
        if re.fullmatch(r"/api/research/\d+/delete", self.path):
            record_id = int(self.path.split("/")[3])
            with database() as db:
                db.execute("DELETE FROM research WHERE id=?", (record_id,))
            return self.send_json({"deleted": record_id})
        return self.send_json({"error": "接口不存在"}, 404)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=int(os.environ.get("PORT", "8931")))
    parser.add_argument("--host", default="0.0.0.0" if PUBLIC_MODE else "127.0.0.1")
    parser.add_argument("--no-collector", action="store_true", help="Serve stored data without automatic collection")
    args = parser.parse_args()
    initialize()
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    server = ThreadingHTTPServer((args.host, args.port), Handler)
    server.collector_enabled = not args.no_collector
    if not args.no_collector:
        threading.Thread(target=scheduler, daemon=True).start()
    print(f"Silicon Watch: http://localhost:{args.port}", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        STOP.set()
        server.server_close()


if __name__ == "__main__":
    main()
