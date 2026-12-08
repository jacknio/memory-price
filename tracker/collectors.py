"""Parse only public price tables. Missing or changed tables fail closed."""
import hashlib
import math
import re
from datetime import datetime, timedelta, timezone
from urllib.parse import urljoin

from bs4 import BeautifulSoup

SOURCES = {
    "dramexchange": {"name": "DRAMeXchange", "url": "https://www.dramexchange.com/",
                     "description": "DRAM、NAND、模组与显存公开现货报价", "cadence": "日 / 周报价"},
    "lambda": {"name": "Lambda", "url": "https://lambda.ai/instances",
               "description": "固定 GPU / 显存 / 实例规模的按需租赁挂牌价", "cadence": "每日留档"},
}
GROUPS = {
    "/Price/Dram_Spot": ("DRAM", "chip", "session", 4),
    "/Price/Module_Spot": ("MODULE", "module", "weekly", 10),
    "/Price/Flash_Spot": ("NAND", "chip", "session", 4),
    "/Price/GDDR_Spot": ("GDDR", "chip", "weekly", 10),
    "/Price/Wafer_Spot": ("NAND", "die", "weekly", 10),
}


def clean(value):
    return " ".join(value.split())


def number(value):
    value = clean(value).replace(",", "").replace("$", "").replace("%", "")
    value = value.replace("▲", "").replace("▼", "").strip()
    result = float(value)
    if not math.isfinite(result):
        raise ValueError("非有限报价")
    return result


def metric_id(source, name):
    return source + "-" + hashlib.sha256(name.encode()).hexdigest()[:14]


def parse_dramexchange(html):
    soup = BeautifulSoup(html, "html.parser")
    results, found = [], set()
    for section in soup.select("div.left_tab"):
        title = section.select_one("td.title_left a[href]")
        if not title or title.get("href") not in GROUPS:
            continue
        path = title["href"]
        category, unit, period, stale_days = GROUPS[path]
        date_el = section.select_one(".tab_time")
        match = re.search(r"([A-Za-z]{3})\.?\s*(\d{1,2})\s+(\d{4})\s+(\d{2}:\d{2})", date_el.get_text(" ", strip=True) if date_el else "")
        if not match:
            raise ValueError("报价时间无法识别：" + path)
        months = {m: i + 1 for i, m in enumerate("Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split())}
        mon, day, year, hm = match.groups()
        hour, minute = map(int, hm.split(":"))
        published = datetime(int(year), months[mon], int(day), hour, minute,
                             tzinfo=timezone(timedelta(hours=8))).isoformat()
        table = next((t for t in section.find_all("table") if "Session Average" in t.get_text(" ", strip=True)), None)
        if table is None:
            raise ValueError("报价表缺失：" + path)
        headers = [clean(c.get_text(" ", strip=True)) for c in table.select_one("tr").find_all(["td", "th"], recursive=False)]
        if len(headers) != 8 or headers[3:6] != ["Session High", "Session Low", "Session Average"] or headers[6] not in ("Session Change", "Average Change"):
            raise ValueError("报价列顺序变更：" + path)
        count_before = len(results)
        for row in table.select("tr"):
            cells = row.find_all(["td", "th"], recursive=False)
            if not cells or not cells[0].select_one(f'a[href="{path}"]'):
                continue
            if len(cells) != 8:
                raise ValueError("报价列结构变更：" + path)
            name = clean(cells[0].get_text(" ", strip=True))
            daily_high, daily_low, high, low, price, change = [number(c.get_text(" ", strip=True)) for c in cells[1:7]]
            if not (0 < low <= price <= high and daily_low > 0 and daily_high >= daily_low):
                raise ValueError("报价区间异常：" + name)
            results.append({"id": metric_id("dramexchange", name), "source": "dramexchange",
                            "name": name, "category": category, "unit": unit, "currency": "USD",
                            "basis": "现货均价", "variant": "", "source_url": urljoin(SOURCES["dramexchange"]["url"], path),
                            "published_at": published, "price": price, "low": low, "high": high,
                            "source_change": change, "change_period": period, "stale_days": stale_days})
        if len(results) == count_before:
            raise ValueError("报价栏目没有可读数据：" + path)
        found.add(path)
    if found != set(GROUPS) or len(results) < 15:
        raise ValueError("公开价格表不完整，保留上次成功数据")
    if len({q["id"] for q in results}) != len(results):
        raise ValueError("公开价格出现重复规格，停止写入以免混合报价")
    return results


def parse_lambda(html):
    soup = BeautifulSoup(html, "html.parser")
    results = []
    for table in soup.find_all("table"):
        if "PRICE/GPU/HR" not in table.get_text(" ", strip=True):
            continue
        panel = table.find_parent(attrs={"role": "tabpanel"})
        tab = soup.find(id=panel.get("aria-labelledby")) if panel else None
        tab_text = clean(tab.get_text()) if tab else ""
        match = re.fullmatch(r"(\d+)\s*[x×]", tab_text)
        if not match:
            raise ValueError("无法确认 GPU 实例规模，停止采集以免混合口径")
        count = int(match.group(1))
        if count <= 0:
            raise ValueError("GPU 实例规模无效")
        count_before = len(results)
        for row in table.select("tbody tr"):
            cells = {c.get("data-label"): clean(c.get_text(" ", strip=True)) for c in row.find_all(["th", "td"])}
            required = ("Plan", "VRAM/GPU", "PRICE/GPU/HR*")
            if not all(cells.get(k) for k in required):
                raise ValueError("GPU 报价表结构变更")
            price = number(cells["PRICE/GPU/HR*"])
            if price <= 0:
                raise ValueError("GPU 报价异常")
            name = cells["Plan"].removeprefix("NVIDIA ") + " · " + cells["VRAM/GPU"]
            variant = f"{count} GPU 实例"
            results.append({"id": metric_id("lambda", name + "|" + variant), "source": "lambda",
                            "name": name, "category": "GPU", "unit": "gpu_hour", "currency": "USD",
                            "basis": "按需挂牌价（税前）", "variant": variant, "source_url": SOURCES["lambda"]["url"],
                            "published_at": None, "price": price, "low": None, "high": None,
                            "source_change": None, "change_period": None, "stale_days": 2})
        if len(results) == count_before:
            raise ValueError("GPU 配置表没有可读报价")
    if len(results) < 5:
        raise ValueError("未找到完整的 GPU 公开报价")
    if len({q["id"] for q in results}) != len(results):
        raise ValueError("GPU 配置出现重复报价，停止写入")
    return results


PARSERS = {"dramexchange": parse_dramexchange, "lambda": parse_lambda}
