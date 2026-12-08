"""Generate a self-contained file:// dashboard from a database snapshot.

Usage: python scripts/build_offline.py [--database path/to/prices.sqlite3]
"""
import argparse
import base64
import json
import re
from pathlib import Path
import sqlite3
import sys
import tempfile
from urllib.parse import urlencode

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
from tracker import store
import server


def inline_json(value):
    return json.dumps(value, ensure_ascii=False, allow_nan=False).replace('<', '\\u003c').replace('>', '\\u003e').replace('&', '\\u0026')


def build(database):
    with tempfile.TemporaryDirectory() as temp:
        with sqlite3.connect(f'{database.resolve().as_uri()}?mode=ro', uri=True) as src:
            with sqlite3.connect(Path(temp) / 'prices.sqlite3') as dst:
                src.backup(dst)
        store.DATA_DIR = Path(temp)
        store.initialize()
        data = store.dashboard()
    data['read_only'] = True
    data['collector'] = {'running': False, 'enabled': False, 'interval_hours': 6, 'next_at': None}
    # Reuse the live service's CSV serializer so offline downloads have identical columns.
    server.dashboard = lambda: data
    handler = object.__new__(server.Handler)
    handler.headers = {'Host': 'localhost'}
    exports = {}
    for selection in [{}, {'index': 'memory'}, *({'metric': m['id']} for m in data['metrics'])]:
        for lang in ('en',):
            query = dict(selection)
            if lang == 'en':
                query['lang'] = lang
            key = '/api/export' + ('?' + urlencode(query) if query else '')
            handler.path = key
            handler.send_csv = lambda out, filename, language: exports.update({key: {'text': '\ufeff' + out.getvalue(), 'filename': filename}})
            handler.do_GET()
    static = ROOT / 'static'
    favicon = 'data:image/svg+xml;base64,' + base64.b64encode((static / 'favicon.svg').read_bytes()).decode()
    app = (static / 'app.js').read_text()
    app = re.sub(r'let language;\ntry .*?catch \{ language = "zh"; \}', 'const language = "en";', app)
    app = re.sub(r'<div class="language-switch".*?</div>', '', app)
    app = re.sub(r'  if\(button.dataset.language\).*?return;\}\n', '', app)
    start = app.index('async function api(')
    end = app.index('async function load(', start)
    app = app[:start] + '''async function api(path) {
  if (path === "/api/dashboard") return OFFLINE_DATA;
  throw new Error("Offline snapshot is read-only");
}
''' + app[end:]
    # Freeze rolling chart windows at generation time, keeping the file usable later.
    app = app.replace('Date.now()', 'new Date(OFFLINE_DATA.generated_at).getTime()').replace('new Date()', 'new Date(OFFLINE_DATA.generated_at)')
    app = app.replace('setInterval(async()=>', '/* Offline snapshot: no background refresh. */\nfalse && setInterval(async()=>')
    app = app.replace('/favicon.svg', favicon)
    app = app.replace('历史数据保存在服务器', '数据已内嵌在此文件').replace('云端数据库', '离线快照').replace('ONLINE WORKSPACE', 'OFFLINE SNAPSHOT')
    app = app.replace('每 6 小时检查一次<br>', '下载后可离线浏览<br>')
    app = app.replace('服务在线期间每 6 小时检查一次；数据已内嵌在此文件，CSV 可随时下载。', '这是离线数据快照，不自动更新。筛选、图表、关注和 CSV 下载均可离线使用。')
    app = app.replace('${heading()}${state.loadError', '${heading()}<div class="note"><strong>离线快照</strong> · ${fmtDate(OFFLINE_DATA.generated_at,true)} · 不自动更新；时间范围以快照生成时间为准。</div>${state.loadError')
    dictionary = (static / 'i18n.js').read_text().replace('const english = {', '''const english = {
  "离线快照":"Offline snapshot", "数据已内嵌在此文件":"Data embedded in this file",
  "下载后可离线浏览":"Browse offline after download",
  "不自动更新；时间范围以快照生成时间为准。":"No automatic updates; time ranges are relative to snapshot generation.",
  "这是离线数据快照，不自动更新。筛选、图表、关注和 CSV 下载均可离线使用。":"This offline snapshot does not update automatically. Filters, charts, watchlists and CSV downloads work offline.",''')
    downloads = '''
document.addEventListener("click", event => {
  const link = event.target.closest('a[download]');
  if (!link) return;
  const entry = OFFLINE_EXPORTS[link.getAttribute('href')];
  if (!entry) return;
  event.preventDefault();
  const url = URL.createObjectURL(new Blob([entry.text], {type:'text/csv;charset=utf-8'}));
  const anchor = document.createElement('a');
  anchor.href = url; anchor.download = entry.filename;
  document.body.append(anchor); anchor.click(); anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
});
'''
    html = (static / 'index.html').read_text()
    html = html.replace('lang="zh-CN"', 'lang="en"')
    html = html.replace('Silicon Watch · 芯片价格观察', 'Silicon Watch · Chip Price Monitor')
    html = html.replace('追踪内存现货与 GPU 租赁价格，从今天开始积累自己的价格历史。', 'Explore memory spot prices and GPU rental prices in an offline snapshot.')
    html = html.replace('正在读取价格档案…', 'Loading price archive…').replace('请启用 JavaScript 以查看价格看板。', 'Please enable JavaScript to view the dashboard.')
    html = html.replace('/favicon.svg', favicon)
    html = html.replace('<link rel="stylesheet" href="/styles.css">', '<style>' + (static / 'styles.css').read_text() + '</style>')
    html = html.replace('  <script src="/i18n.js" defer></script>\n', '').replace('  <script src="/app.js" defer></script>\n', '')
    js = 'const OFFLINE_DATA = ' + inline_json(data) + ';\nconst OFFLINE_EXPORTS = ' + inline_json(exports) + ';\n' + dictionary + '\n' + downloads + '\n' + app
    html = html.replace('</body>', '<script>' + js.replace('</script', '<\\/script') + '</script>\n</body>')
    output = ROOT / 'silicon-watch-offline.html'
    output.write_text(html)
    print(f'{output}: {output.stat().st_size:,} bytes, {data["snapshot_count"]} snapshots')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--database', type=Path, default=ROOT / ('seed/prices.sqlite3' if (ROOT / 'seed/prices.sqlite3').exists() else 'data/prices.sqlite3'))
    build(parser.parse_args().database)
