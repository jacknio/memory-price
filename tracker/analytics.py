"""Transparent, versioned research index. No market-share weights or backfill."""
import math
from datetime import datetime, timedelta, timezone


INDEX_MEMBERS = (
    "DDR5 16Gb (2Gx8) 4800/5600",
    "DDR4 16Gb (2Gx8) 3200",
    "DDR4 8Gb (1Gx8) 3200",
    "DDR3 4Gb 512Mx8 1600/1866",
)


def change_over_days(history, days, value_key="price"):
    if len(history) < 2:
        return None
    last = history[-1]
    target = datetime.fromisoformat(last["observed_at"]) - timedelta(days=days)
    candidates = [p for p in history[:-1] if datetime.fromisoformat(p["observed_at"]) <= target]
    if not candidates:
        return None
    baseline = candidates[-1]
    if (target - datetime.fromisoformat(baseline["observed_at"])).total_seconds() > 3 * 86400:
        return None
    return round((last[value_key] / baseline[value_key] - 1) * 100, 3)


def memory_index(metrics, now=None):
    """Fixed basket of four DRAM price relatives, arithmetic weights of 25%.

    Only compute when all component publications refer to the same source instant.
    Group simultaneous observations before computing; never emit partially updated
    baskets. The first complete, synchronized observation is the immutable base.
    Historical reconstruction uses only observations available at each event time.
    """
    now = now or datetime.now(timezone.utc)
    by_name = {m["name"]: m for m in metrics if m["source"] == "dramexchange"
               and m["category"] == "DRAM" and m["currency"] == "USD" and m["unit"] == "chip"}
    members = [{"name": name, "metric_id": by_name[name]["id"] if name in by_name else None,
                "weight": .25, "base_price": None, "latest_price": None, "relative": None,
                "contribution": None} for name in INDEX_MEMBERS]
    events = {}
    for name in INDEX_MEMBERS:
        for point in by_name.get(name, {}).get("history", []):
            if not point.get("published_at") or not math.isfinite(point["price"]) or point["price"] <= 0:
                continue
            events.setdefault(point["observed_at"], []).append((name, point))
    current, history, base, latest_used = {}, [], None, None
    for stamp in sorted(events, key=datetime.fromisoformat):
        for name, point in events[stamp]:
            current[name] = point
        if len(current) != len(INDEX_MEMBERS):
            continue
        dates = {datetime.fromisoformat(p["published_at"]) for p in current.values()}
        if len(dates) != 1:
            continue
        if base is None:
            base = {name: current[name]["price"] for name in INDEX_MEMBERS}
        value = 100 * math.fsum(.25 * current[name]["price"] / base[name] for name in INDEX_MEMBERS)
        source_time = current[INDEX_MEMBERS[0]]["published_at"]
        history.append({"observed_at": stamp, "published_at": source_time, "value": value})
        latest_used = current.copy()
    latest = history[-1] if history else None
    current_dates = [datetime.fromisoformat(p["published_at"]) for p in current.values()]
    newest = max(current_dates) if current_dates else None
    coverage = sum(d == newest for d in current_dates)
    complete = coverage == len(INDEX_MEMBERS)
    if latest:
        for member in members:
            name = member["name"]
            member["base_price"] = base[name]
            member["latest_price"] = latest_used[name]["price"]
            member["relative"] = 100 * latest_used[name]["price"] / base[name]
            member["contribution"] = member["relative"] * .25
    return {
        "id": "sw-dram-ew-v1", "name": "内存综合价格指数", "symbol": "SW DRAM",
        "version": 1, "base_value": 100, "base_at": history[0]["observed_at"] if history else None,
        "base_published_at": history[0]["published_at"] if history else None,
        "formula": "100 × Σ [0.25 × (本期成分均价 / 基期成分均价)]",
        "scope": "DRAM · 4 个非 eTT 规格 · 固定等权 · 自定义研究指数",
        "members": members, "history": history, "latest": latest,
        "coverage": coverage, "member_count": len(INDEX_MEMBERS),
        "complete": complete, "status": "ok" if complete and latest else "incomplete",
        "stale": bool(latest and (now - datetime.fromisoformat(latest["published_at"])).total_seconds() > 4 * 86400),
        "collection_stale": any(name not in by_name or
            (now - datetime.fromisoformat(by_name[name]["last_seen"])).total_seconds() > 86400 for name in INDEX_MEMBERS),
        "change_previous": (latest["value"] / history[-2]["value"] - 1) * 100 if len(history) > 1 else None,
        "change_since_base": latest["value"] - 100 if latest else None,
        "change_7d": change_over_days(history, 7, "value"),
        "change_30d": change_over_days(history, 30, "value"),
    }
