"use strict";

const $ = (s, root = document) => root.querySelector(s);
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const paths = {
  grid:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  chart:'<path d="M3 3v18h18M6 15l5-5 4 3 6-8"/>',
  chip:'<rect x="6" y="6" width="12" height="12" rx="2"/><rect x="9" y="9" width="6" height="6" rx="1"/><path d="M9 3v3m6-3v3M9 18v3m6-3v3M3 9h3m-3 6h3m12-6h3m-3 6h3"/>',
  layers:'<path d="m12 3 10 5-10 5L2 8l10-5Zm-9 10 9 5 9-5M3 18l9 5 9-5"/>',
  database:'<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v7c0 4 16 4 16 0V5M4 12v7c0 4 16 4 16 0v-7"/>',
  pulse:'<path d="M2 12h5l3-8 4 16 3-8h5"/>',
  book:'<path d="M4 3h14a2 2 0 0 1 2 2v16H5a3 3 0 0 1-3-3V5a2 2 0 0 1 2-2Zm-2 15a3 3 0 0 1 3-3h15M7 7h8m-8 4h5"/>',
  star:'<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z"/>',
  refresh:'<path d="M20 7v5h-5M4 17v-5h5M6.1 6a8 8 0 0 1 13 2M4.9 16a8 8 0 0 0 13 2"/>',
  download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
  arrow:'<path d="M5 12h14m-5-5 5 5-5 5"/>',
  external:'<path d="M14 3h7v7m0-7L10 14M11 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-6"/>',
  search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  check:'<path d="m5 12 4 4L19 6"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.1"/>',
  close:'<path d="m6 6 12 12M6 18 18 6"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
  server:'<rect x="3" y="3" width="18" height="7" rx="2"/><rect x="3" y="14" width="18" height="7" rx="2"/><path d="M7 6.5h.1M7 17.5h.1M12 6.5h5M12 17.5h5"/>',
  trash:'<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/>',
};
const icon = (name, cls = "") => `<svg class="icon ${cls}" viewBox="0 0 24 24" aria-hidden="true">${paths[name] || paths.chip}</svg>`;
const categories = {ALL:"全部", DRAM:"DRAM", NAND:"NAND", MODULE:"内存模组", GDDR:"显存", GPU:"GPU 算力", SAVED:"关注"};
const pages = {overview:["市场总览","MARKET OVERVIEW"],prices:["价格清单","PRICE MONITOR"],supply:["供需观察","SUPPLY & DEMAND"],sources:["数据与采集","DATA & SOURCES"]};
const units = {chip:"颗",die:"die",module:"条",gpu_hour:"GPU·时"};
let favorites;
try { favorites = new Set(JSON.parse(localStorage.getItem("silicon-favorites") || "null") || []); } catch { favorites = new Set(); }
let language;
try { language = localStorage.getItem("silicon-language") === "en" ? "en" : "zh"; } catch { language = "zh"; }
const initialHash = location.hash.slice(1);
const state = {data:null, page:pages[initialHash] ? initialHash : "overview", filter:"ALL", query:"", selected:null,
  chartCategory:"DRAM", mode:"history", period:30, normalized:false, trendPeriod:30, trendNormalized:false, indexPeriod:30, sort:"default", descending:false, favorites,
  busy:false, loadError:null, menu:false, detailSelected:null, language};
const money = (n, digits = 3) => n == null ? "—" : "$" + Number(n).toLocaleString("en-US", {minimumFractionDigits:digits, maximumFractionDigits:digits});
const pct = (n) => n == null ? "—" : `${n > 0 ? "+" : ""}${n.toFixed(2)}%`;
const changeClass = (n) => n == null || n === 0 ? "flat" : n > 0 ? "up" : "down";
const change = n => `<span class="change ${changeClass(n)}">${n == null ? "—" : (n > 0 ? "↗ " : n < 0 ? "↘ " : "") + pct(n)}</span>`;
function fmtDate(value, full = false, source = false) {
  if (!value) return state.language === "en" ? "Not provided" : "未提供";
  return new Intl.DateTimeFormat(state.language === "en" ? "en-US" : "zh-CN", {year:full ? "numeric" : undefined, month:"2-digit",day:"2-digit",
    ...(full ? {hour:"2-digit",minute:"2-digit",hour12:false} : {}), ...(source ? {timeZone:"Asia/Taipei"} : {})}).format(new Date(value));
}
function todayLabel() { return new Intl.DateTimeFormat("en-GB",{day:"2-digit",month:"short",year:"numeric"}).format(new Date()).toUpperCase(); }
const metric = id => state.data?.metrics.find(m => m.id === id);
const selectedMetric = () => metric(state.selected) || state.data?.metrics[0];
function exportUrl(params = {}) {
  const query = new URLSearchParams(params);
  if (state.language === "en") query.set("lang", "en");
  return "/api/export" + (query.toString() ? "?" + query : "");
}
const daysTracked = () => state.data?.first_observed_at ? Math.floor((Date.now() - new Date(state.data.first_observed_at)) / 86400000) + 1 : 0;
const sampleDays = () => new Set((state.data?.metrics || []).flatMap(m => m.history.map(h => h.observed_at.slice(0,10)))).size;

async function api(path, options = {}) {
  const res = await fetch(path, options);
  if (!res.ok) { let msg; try { msg = (await res.json()).error; } catch {} throw new Error(msg || `请求失败 (${res.status})`); }
  return res.json();
}
async function load({silent = false} = {}) {
  try {
    const data = await api("/api/dashboard");
    state.data = data; state.loadError = null;
    if (!state.selected && data.metrics.length) {
      state.selected = data.metrics.find(m => m.name.startsWith("DDR5 16Gb") && !m.name.includes("eTT"))?.id || data.metrics[0].id;
    }
    if (!silent) render();
    return data;
  } catch (e) {
    state.loadError = e.message;
    if (!silent) render();
    return null;
  }
}
function toast(message) {
  const el = $("#toast"); el.textContent = message; i18n.localize(el, state.language); el.classList.add("visible");
  clearTimeout(toast.timeout); toast.timeout = setTimeout(() => el.classList.remove("visible"), 4200);
}
function nav(page, filter) {
  state.page = page; state.filter = filter || "ALL"; state.query = ""; state.menu = false;
  history.replaceState(null,"",`#${page}`); render(); window.scrollTo({top:0,behavior:"smooth"});
}
function saveFavorite(id) {
  state.favorites.has(id) ? state.favorites.delete(id) : state.favorites.add(id);
  try { localStorage.setItem("silicon-favorites", JSON.stringify([...state.favorites])); } catch { toast("浏览器无法保存关注列表，本次会话内仍可使用"); }
}

function sidebar() {
  return `<aside class="sidebar ${state.menu ? "open" : ""}" aria-label="主导航">
    <a class="brand" href="#overview" data-page="overview"><img src="/favicon.svg" alt=""><div class="brand-copy"><div class="brand-name">Silicon Watch<span class="up">.</span></div><div class="brand-sub">芯片价格观察</div></div></a>
    <div class="nav-label">工作空间</div>
    ${[["overview","grid","市场总览"],["prices","chart","价格清单"],["supply","pulse","供需观察"]].map(([key,i,label]) => `<button class="nav-link ${state.page === key && state.filter !== "SAVED" ? "active" : ""}" data-page="${key}" title="${label}">${icon(i)}<span>${label}</span></button>`).join("")}
    <div class="sidebar-divider"></div><div class="nav-label">我的研究</div>
    <button class="nav-link ${state.filter === "SAVED" ? "active" : ""}" data-action="saved" title="我的关注">${icon("star")}<span>我的关注</span></button>
    <button class="nav-link ${state.page === "sources" ? "active" : ""}" data-page="sources" title="数据与采集">${icon("database")}<span>数据与采集</span></button>
    <div class="sidebar-bottom"><div class="local-status"><div class="status-line"><i class="dot ${state.data?.collector.enabled ? "" : "off"}"></i>${state.data?.collector.enabled ? "自动采集已启用" : "自动采集未启用"}</div><p>每 6 小时检查一次<br>${state.data?.read_only ? "历史数据保存在服务器" : "历史数据保存在本机"}</p></div>
    <div class="profile"><div class="avatar">SW</div><div><strong>个人研究空间</strong><small>${state.data?.read_only ? "ONLINE WORKSPACE" : "LOCAL WORKSPACE"}</small></div></div></div>
  </aside><div class="mobile-overlay ${state.menu ? "visible" : ""}" data-action="menu"></div>`;
}
function heading() {
  const desc = {overview:"跟踪内存与算力价格，积累自己的市场时间序列。", prices:"统一查看规格、报价口径与采集历史。", supply:"把价格信号与厂商披露的出货量放在一起看。", sources:"公开报价、采集状态与每一条记录的来源。"};
  const last = state.data?.sources.map(s => s.last_success).filter(Boolean).sort().at(-1);
  return `<div class="page-heading"><div><div class="eyebrow">${pages[state.page][1]}</div><h1>${state.filter === "SAVED" ? "我的关注" : pages[state.page][0]}</h1><p>${desc[state.page]}</p></div>
    <div class="heading-actions"><div class="last-check">最近采集<span class="mono">${last ? fmtDate(last,true) : "尚未采集"}</span></div>
    <a class="btn export-top" href="${exportUrl()}" download>${icon("download")}导出 CSV</a>${state.data?.read_only ? "" : `<button class="btn primary" data-action="collect" ${state.busy ? "disabled" : ""}>${icon("refresh", state.busy ? "spin" : "")}${state.busy ? "采集中…" : "采集数据"}</button>`}</div></div>`;
}
function headlineMetrics() {
  const ms = state.data.metrics;
  return [ms.find(m => m.name === "DDR5 16Gb (2Gx8) 4800/5600"), ms.find(m => m.name === "DDR4 16Gb (2Gx8) 3200"),
    ms.find(m => m.name === "512Gb TLC"), ms.find(m => m.name === "H100 SXM · 80 GB" && m.variant === "1 GPU 实例")];
}
function stats() {
  const labels = ["DDR5 16Gb","DDR4 16Gb","NAND TLC 512Gb","H100 SXM 80GB"];
  return `<div class="stats">${headlineMetrics().map((m,i) => `<button class="stat ${m?.id === state.selected ? "active" : ""}" ${m ? `data-select="${m.id}"` : "disabled"} aria-label="查看 ${labels[i]} 历史">
    <div class="stat-top">${icon(i === 3 ? "server" : i === 2 ? "layers" : "chip")}<span>${labels[i]}</span><span class="stat-type">${i === 3 ? "COMPUTE" : "SPOT"}</span></div>
    <div class="stat-value">${money(m?.latest?.price, i === 3 ? 2 : 3)}<small>/ ${i === 3 ? "GPU·时" : i === 2 ? "die" : "颗"}</small></div>
    <div class="stat-bottom">${change(m?.latest?.source_change ?? null)}<span class="${m?.stale ? "warn" : "muted"}">${i === 3 ? "Lambda · 单 GPU 实例" : `${fmtDate(m?.latest?.published_at,false,true)} · ${m?.latest?.change_period === "weekly" ? "来源周变动" : "来源期变动"}`}</span></div>
    </button>`).join("")}</div>`;
}

function compositeSection() {
  const idx=state.data.memory_index;
  if(!idx)return `<div class="error-banner">指数服务正在更新，请稍后刷新页面。</div>`;
  const series={name:idx.name,category:"INDEX",history:idx.history.map(p=>({...p,price:p.value}))};
  const flag=!idx.complete ? "等待完整成分" : idx.stale ? "来源报价较旧" : idx.collection_stale ? "采集待更新" : "成分完整";
  return `<section class="composite-section" aria-label="内存综合价格指数"><div class="section-heading"><div><div class="eyebrow">MEMORY COMPOSITE <span>/</span> SW DRAM</div><h2>内存综合价格指数 <span class="tag ${idx.complete&&!idx.stale&&!idx.collection_stale ? "lime" : "amber"}">${flag}</span></h2></div>${periodControls("index",state.indexPeriod)}</div>
    <div class="composite-body"><div class="index-readout"><div class="index-number"><strong>${idx.latest ? idx.latest.value.toFixed(2) : "—"}</strong><span>PTS</span></div><div class="index-base-change">${change(idx.change_since_base)}<span>较基期</span></div><p>4 个 DRAM 规格 · 各占 25%<br>首次完整采样 = 100</p><div class="index-dates"><span>基准采集日 <b>${idx.base_at ? fmtDate(idx.base_at,true).split(" ")[0].replace(/,$/, "") : "待建立"}</b></span><span>当前来源日期 <b>${idx.latest ? fmtDate(idx.latest.published_at,false,true) : "—"}</b></span></div></div>
      <div class="index-chart-area"><div class="chart composite-chart" id="index-chart">${historyChart(series,{scope:"index",period:state.indexPeriod,normalized:false,index:true})}</div><div class="index-chart-caption"><span><i class="circle-key"></i>DRAM 等权指数 · ${idx.history.length} 个有效观察点</span><a class="text-btn" href="${exportUrl({index:"memory"})}" download>${icon("download")}指数 CSV</a></div></div></div>
    <div class="index-bottom"><div><span>较上一观察期</span>${change(idx.change_previous)}</div><div><span>7 日变化</span>${change(idx.change_7d)}</div><div><span>30 日变化</span>${change(idx.change_30d)}</div><div><span>同一期成分覆盖</span><b class="mono">${idx.coverage} / ${idx.member_count}</b></div></div>
    <details class="index-method"><summary>成分与计算方法 <span>自定义研究指数 · 非出货量加权</span></summary><div class="index-method-content"><p class="index-formula mono">${esc(idx.formula)}</p><p>固定成分与固定基期，只在 4 个成分都有同一来源时点的报价时生成指数。缺失或日期不一致时保留上一有效点，不重新分配权重；新增品种不会改变本版指数。DDR3 也在篮子中，指数描述此篮子的现货价格变化。</p><div class="table-wrap"><table class="index-members"><thead><tr><th>固定成分</th><th>权重</th><th>基期均价</th><th>相对基期</th></tr></thead><tbody>${idx.members.map(m=>`<tr><td>${m.metric_id ? `<button data-detail="${m.metric_id}">${esc(m.name)}</button>` : esc(m.name)}</td><td class="mono">25%</td><td class="mono">${money(m.base_price)}</td><td class="mono">${m.relative==null ? "—" : m.relative.toFixed(2)}</td></tr>`).join("")}</tbody></table></div><p>NAND、eTT、模组、显存、HBM 与 GPU 不计入这个 DRAM 指数。价格变化不能直接解释为 AI 需求或出货量变化。</p></div></details>
    ${!idx.complete ? `<p class="index-warning">当前成分不完整或来源日期不同，等待同一期完整报价；显示的是最近有效指数。</p>` : ""}</section>`;
}

function rangeChart() {
  let rows = state.data.metrics.filter(m => m.category === state.chartCategory && m.latest);
  if (state.chartCategory === "GPU") rows = rows.filter(m => m.variant === "1 GPU 实例");
  rows = rows.slice(0,9);
  if (!rows.length) return `<div class="empty-state">此类别尚无报价</div>`;
  const mobile = window.innerWidth <= 700;
  const width = mobile ? 354 : 760, left = mobile ? 138 : 187, right = mobile ? 290 : 690, top = 20, rowH = 32, bottom = 35;
  const h = top + rows.length * rowH + bottom;
  const max = Math.max(...rows.map(m => m.latest.high || m.latest.price)) * 1.1;
  const x = v => left + v / max * (right - left);
  const tickCount = mobile ? 4 : 5;
  const ticks = Array.from({length:tickCount},(_,i) => max / (tickCount-1) * i);
  return `<svg viewBox="0 0 ${width} ${h}" role="img" aria-label="${categories[state.chartCategory]} 当前公开报价区间，圆点为均价；不是历史走势">
    ${ticks.map(v => `<line class="grid" x1="${x(v)}" x2="${x(v)}" y1="8" y2="${h-bottom+4}"/><text x="${x(v)}" y="${h-10}" text-anchor="middle">$${v >= 100 ? v.toFixed(0) : v.toFixed(1)}</text>`).join("")}
    ${rows.map((m,i) => {
      const p = m.latest, y = top + i * rowH + 10, active = m.id === state.selected;
      const name = m.name.replace(" (2Gx8)","").replace(" (1Gx8)","").replace("512Mx8 ","");
      return `<g class="range-row" tabindex="0" role="button" data-detail="${m.id}" aria-label="${esc(m.name)} ${money(p.price)}，查看历史"><title>${esc(m.name)} · ${money(p.price)} · ${p.low != null ? money(p.low) + "–" + money(p.high) : m.variant}</title>
        <rect class="range-hit" x="0" y="${y-14}" width="${width-5}" height="30" rx="4"/>
        <text class="chart-label ${active ? "selected-label" : ""}" x="0" y="${y+3}" ${name.length > (mobile ? 21 : 25) ? `textLength="${mobile ? 127 : 168}" lengthAdjust="spacingAndGlyphs"` : ""}>${esc(name)}</text>
        ${p.low != null ? `<line x1="${x(p.low)}" x2="${x(p.high)}" y1="${y}" y2="${y}" stroke="${active ? "#95b973" : "#46604b"}" stroke-width="5" stroke-linecap="round"/><line x1="${x(p.low)}" x2="${x(p.low)}" y1="${y-5}" y2="${y+5}" stroke="#78946a"/><line x1="${x(p.high)}" x2="${x(p.high)}" y1="${y-5}" y2="${y+5}" stroke="#78946a"/>` : `<line x1="${left}" x2="${x(p.price)}" y1="${y}" y2="${y}" stroke="#334836" stroke-width="3"/>`}
        <circle cx="${x(p.price)}" cy="${y}" r="${active ? 5 : 4}" fill="${active ? "#d0f5a8" : "#a5be94"}" stroke="#121a13" stroke-width="2"/>
        <text class="price-label" x="${width-6}" y="${y+3}" text-anchor="end">${money(p.price, m.category === "GPU" ? 2 : 3)}</text></g>`;
    }).join("")}</svg>`;
}
function historyChart(m, {detail=false,scope=detail ? "detail" : "trend",period=state.period,normalized=state.normalized,index=false} = {}) {
  if (!m?.history.length) return `<div class="empty-state">尚未采集到历史</div>`;
  const cutoff = Date.now() - period * 86400000;
  const points = m.history.filter(p => period === 0 || new Date(p.observed_at).getTime() >= cutoff);
  if (!points.length) return `<div class="empty-state"><p>此区间没有采集记录。</p><button class="text-btn" data-period="0" data-period-scope="${scope}">查看全部历史 ${icon("arrow")}</button></div>`;
  const mobile = window.innerWidth <= 700;
  const w = mobile ? 354 : 760, h = index ? 180 : mobile ? 237 : 267, l = mobile ? 10 : 18, r = mobile ? 288 : 673, t = 22, b = h-39;
  const values = points.map(p => normalized ? p.price / points[0].price * 100 : p.price);
  const valMin = Math.min(...values), valMax = Math.max(...values), pad = (valMax-valMin) * .25 || valMax * .05;
  const min = Math.max(0,valMin-pad), max = valMax+pad;
  const firstTime = new Date(points[0].observed_at).getTime(), lastTime = new Date(points.at(-1).observed_at).getTime();
  const start = firstTime === lastTime ? firstTime - 86400000 : firstTime;
  const end = firstTime === lastTime ? lastTime + 86400000 : lastTime;
  const x = p => l + (new Date(p.observed_at).getTime()-start) / (end-start) * (r-l);
  const y = v => b - (v-min) / (max-min) * (b-t);
  const coords = points.map((p,i) => [x(p),y(values[i])]);
  const path = coords.map(([xx,yy],i)=>`${i ? "L" : "M"}${xx.toFixed(2)},${yy.toFixed(2)}`).join(" ");
  return `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(m.name)} 历史${index ? "指数" : "价格"}，${points.length} 个真实采集点${normalized ? "，起点归一为100" : ""}">
    <defs><linearGradient id="area-${scope}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c3ed91" stop-opacity=".13"/><stop offset="1" stop-color="#c3ed91" stop-opacity="0"/></linearGradient></defs>
    ${Array.from({length:5},(_,i)=>{const v=min+(max-min)*i/4,yy=y(v);return `<line class="grid" x1="${l}" x2="${r}" y1="${yy}" y2="${yy}"/><text x="${r+14}" y="${yy+3}">${normalized||index ? "" : "$"}${v.toFixed(index || normalized || m.category === "GPU" ? 2 : 3)}</text>`;}).join("")}
    ${index&&min<=100&&max>=100 ? `<line x1="${l}" x2="${r}" y1="${y(100)}" y2="${y(100)}" stroke="#586950" stroke-dasharray="4 5"/>` : ""}
    ${points.length > 1 ? `<path class="history-area" d="${path} L${coords.at(-1)[0]},${b} L${coords[0][0]},${b} Z" fill="url(#area-${scope})"/><path class="history-line" d="${path}" fill="none" stroke="#c3ed91" stroke-width="2" stroke-linejoin="round"/>` : `<line x1="${coords[0][0]}" x2="${coords[0][0]}" y1="${t}" y2="${b}" stroke="#43553b" stroke-dasharray="3 5"/>`}
    ${points.map((p,i)=>`<g><circle cx="${coords[i][0]}" cy="${coords[i][1]}" r="${points.length===1 ? 9 : 7}" fill="#c3ed9118"/><circle class="history-point" tabindex="0" role="img" aria-label="${fmtDate(p.observed_at,true)}，${index ? p.price.toFixed(2)+" 点" : money(p.price)}" data-point="${esc(JSON.stringify({price:p.price,time:p.observed_at,published:p.published_at,index,normalized,plotted:values[i]}))}" cx="${coords[i][0]}" cy="${coords[i][1]}" r="${points.length===1 ? 4 : 3}" fill="#c3ed91"><title>${fmtDate(p.observed_at,true)} · ${index ? p.price.toFixed(2)+" 点" : money(p.price)}</title></circle></g>`).join("")}
    ${(points.length===1 ? [.5] : [0,.5,1]).map(f=>`<text x="${l+f*(r-l)}" y="${h-12}" text-anchor="${f===0 ? "start" : f===1 ? "end" : "middle"}">${fmtDate(new Date(start+(end-start)*f).toISOString(),end-start<86400000)}</text>`).join("")}
    </svg>${points.length === 1 ? `<div class="chart-history-empty"><strong>${index ? "基准点已建立" : "第一笔报价，已存档"}</strong><p>${index ? "首笔指数为 100 · 后续完整报价形成走势" : "正在积累真实历史 · 新报价出现后形成曲线"}</p></div>` : ""}`;
}
function chartSection() {
  const m = selectedMetric();
  return `<section class="chart-panel" aria-label="价格走势图" id="price-trends"><div class="section-heading"><h2>价格走势图 <small>${state.mode==="history"&&state.trendNormalized ? "BASE 100" : "USD"}</small></h2><div class="segmented" aria-label="图表模式"><button data-mode="history" class="${state.mode === "history" ? "active" : ""}">历史走势</button><button data-mode="range" class="${state.mode === "range" ? "active" : ""}">报价区间</button></div></div>
    <div class="chart-toolbar">${state.mode === "range" ? `<select id="chart-category" aria-label="选择图表类别">${Object.entries(categories).filter(([k]) => !["ALL","SAVED"].includes(k)).map(([k,v]) => `<option value="${k}" ${state.chartCategory===k ? "selected" : ""}>${v}${k === "GPU" ? " · 单 GPU 实例" : " · 现货报价"}</option>`).join("")}</select><div class="chart-legend"><span><i class="line-key"></i>低价—高价</span><span><i class="circle-key"></i>${state.chartCategory === "GPU" ? "挂牌价" : "均价"}</span></div>` : `<select id="history-metric" aria-label="选择历史指标">${state.data.metrics.map(m => `<option value="${m.id}" ${m.id===state.selected ? "selected" : ""}>${esc(m.name)} ${esc(m.variant)}</option>`).join("")}</select>${periodControls("trend",state.trendPeriod)}`}</div>
    ${state.mode==="history" ? `<div class="trend-readout"><div><strong class="mono">${money(m?.latest?.price,m?.category==="GPU" ? 2 : 3)}</strong><span>USD / ${units[m?.unit]||"—"}</span>${change(m?.latest?.source_change??null)}<small class="muted tiny">${m?.latest?.change_period==="weekly" ? "来源周变动" : m?.latest?.change_period ? "来源期变动" : "变动未披露"}</small></div><div class="segmented" aria-label="走势图单位"><button data-main-unit="usd" class="${!state.trendNormalized ? "active" : ""}">实际价格</button><button data-main-unit="normalized" class="${state.trendNormalized ? "active" : ""}">起点 100</button></div></div>` : ""}
    <div class="chart" id="main-chart">${state.mode === "range" ? rangeChart() : historyChart(m,{period:state.trendPeriod,normalized:state.trendNormalized})}</div>
    <div class="metric-picks">${headlineMetrics().filter(Boolean).map(m=>`<button class="${state.selected===m.id&&state.mode==="history" ? "active" : ""}" data-select="${m.id}">${esc(m.name.startsWith("DDR") ? m.name.split(" (")[0] : m.name.split(" ·")[0])}</button>`).join("")}</div>
    <div class="chart-note">${icon("info")}<span>${state.mode === "range" ? (state.chartCategory === "GPU" ? "每 GPU 每小时税前挂牌价；固定单 GPU 实例，不代表硬件售价或实际利用率。" : "当前来源报价区间，不是历史波动区间。点击品种查看采集历史；不同规格分别记录。") : "横轴为实际采集时间。只绘制存档点，连线不代表期间每天都有报价；来源时间单独保留。"}</span></div></section>`;
}
function periodControls(scope="detail",period=state.period) {
  return `<div class="segmented" aria-label="历史时间范围">${[[7,"7D"],[30,"30D"],[90,"90D"],[0,"全部"]].map(([p,label])=>`<button data-period="${p}" data-period-scope="${scope}" class="${period===p ? "active" : ""}">${label}</button>`).join("")}</div>`;
}
function archivePanel() {
  const observedDays = new Set(state.data.metrics.flatMap(m => m.history.map(h => h.observed_at.slice(0,10))));
  const today = new Date();
  const dates = Array.from({length:14},(_,i)=>new Date(today.getTime()-(13-i)*86400000).toISOString().slice(0,10));
  const days = sampleDays(), next = state.data.collector.next_at;
  return `<aside class="archive-panel"><div class="archive-top"><h2>自己的价格历史</h2>${icon("database")}</div>
    <div class="archive-day">${String(days).padStart(2,"0")}<small>个采样日</small></div><div class="archive-sub">${state.data.snapshot_count} 条真实记录 · ${state.data.metrics.length} 个价格序列</div>
    <div class="activity-grid" aria-label="最近14天的真实采集覆盖">${dates.map(d=>`<span class="${observedDays.has(d) ? "sampled" : ""}" title="${d} · ${observedDays.has(d) ? "有采集记录" : "无采集记录"}"></span>`).join("")}</div><div class="activity-labels"><span>14 DAYS AGO</span><span>TODAY · UTC</span></div>
    <div class="archive-steps"><div class="archive-step"><i class="step-dot ${days ? "done" : ""}">${days ? icon("check") : ""}</i><div><strong>从今天开始留档</strong><small>${state.data.first_observed_at ? fmtDate(state.data.first_observed_at,true) : "等待首笔采集"}</small></div></div>
      <div class="archive-step"><i class="step-dot ${days>=2 ? "done" : ""}">${days>=2 ? icon("check") : ""}</i><div><strong>持续积累价格序列</strong><small>新报价去重保存，原始页面可追溯</small></div></div>
      <div class="archive-step"><i class="step-dot ${days>=8 ? "done" : ""}">${days>=8 ? icon("check") : ""}</i><div><strong>7 日 / 30 日变化</strong><small>拥有对应基准日后自动计算</small></div></div></div>
    <div class="archive-footer"><span>${state.data.collector.enabled ? "下次检查" : "自动采集未启用"}</span><span class="mono">${state.data.collector.enabled && next ? fmtDate(next,true) : "—"}</span></div></aside>`;
}

function filteredMetrics() {
  let ms = state.data.metrics.filter(m => (state.filter === "ALL" || (state.filter === "SAVED" ? state.favorites.has(m.id) : m.category === state.filter)) &&
    `${m.name} ${m.variant} ${m.category} ${categories[m.category]}`.toLowerCase().includes(state.query.toLowerCase().trim()));
  const order = {DRAM:0,NAND:1,MODULE:2,GDDR:3,GPU:4};
  ms.sort((a,b) => {
    if (state.sort === "price") return (a.latest.price - b.latest.price) * (state.descending ? -1 : 1);
    if (state.sort === "change") {
      if (a.latest.source_change == null && b.latest.source_change == null) return a.name.localeCompare(b.name) || a.variant.localeCompare(b.variant);
      if (a.latest.source_change == null) return 1;
      if (b.latest.source_change == null) return -1;
      return (a.latest.source_change-b.latest.source_change) * (state.descending ? -1 : 1);
    }
    const featured = headlineMetrics().filter(Boolean).map(m=>m.id);
    const ai = featured.indexOf(a.id), bi = featured.indexOf(b.id);
    if (ai !== -1 || bi !== -1) return (ai===-1 ? 99 : ai)-(bi===-1 ? 99 : bi);
    return order[a.category]-order[b.category] || a.name.localeCompare(b.name) || a.variant.localeCompare(b.variant);
  });
  return ms;
}
function tableRows() {
  const all = filteredMetrics(), ms = state.page === "overview" ? all.slice(0,8) : all;
  if (!ms.length) return `<tr><td colspan="8"><div class="table-empty">${icon(state.filter === "SAVED" ? "star" : "search")}${state.filter === "SAVED" && !state.query ? "点击价格行左侧的星标，添加关注品种。" : "没有匹配的品种，试试其他关键词。"}</div></td></tr>`;
  return ms.map(m => {
    const p = m.latest, source = state.data.sources.find(s => s.id === m.source);
    return `<tr class="${m.id===state.selected ? "selected" : ""}" data-detail="${m.id}"><td><button class="icon-btn star ${state.favorites.has(m.id) ? "saved" : ""}" data-favorite="${m.id}" aria-label="${state.favorites.has(m.id) ? "取消关注" : "关注"} ${esc(m.name)}" aria-pressed="${state.favorites.has(m.id)}">${icon("star")}</button></td>
      <td><button class="metric-name" data-detail="${m.id}" style="padding:0;text-align:left">${esc(m.name)}</button><span class="metric-sub">${esc(m.variant || (m.unit === "die" ? "NAND 晶圆报价 · USD / die" : `${categories[m.category]} · USD / ${units[m.unit]}`))}</span></td>
      <td class="num"><span class="price">${money(p.price,m.category === "GPU" ? 2 : 3)}</span></td>
      <td class="num">${change(p.source_change)}<span class="metric-sub">${p.change_period === "weekly" ? "周报价" : p.change_period === "session" ? "交易时段" : "未披露"}</span></td>
      <td class="num"><span class="change ${changeClass(m.change_7d)}" title="相对7天前实际采集记录；缺少基准则不计算">${pct(m.change_7d)}</span></td>
      <td class="num"><span class="change ${changeClass(m.change_30d)}" title="相对30天前实际采集记录；缺少基准则不计算">${pct(m.change_30d)}</span></td>
      <td><span class="muted tiny">${esc(source?.name)}</span><span class="metric-sub">${esc(m.basis)}</span></td>
      <td class="num"><div class="source-date"><span class="date ${m.stale || m.collection_stale ? "warn" : ""}">${fmtDate(p.published_at || m.last_seen,false,!!p.published_at)}</span>${m.stale || m.collection_stale ? `<i class="dot warn" title="${m.collection_stale ? "超过24小时未成功读取此品种" : "来源报价较旧"}"></i>` : ""}</div><span class="metric-sub">${p.published_at ? "来源日期 · UTC+8" : "读取日期 · 本地"}</span></td></tr>`;
  }).join("");
}
function priceTable() {
  return `<section class="price-section"><div class="section-heading"><h2>${state.page === "overview" ? "价格清单" : state.filter === "SAVED" ? "关注品种" : "全部价格"}<small>${String(state.data.metrics.length).padStart(2,"0")}</small></h2>
    <label class="search">${icon("search")}<input type="search" id="price-search" aria-label="搜索型号、规格" placeholder="搜索型号、规格…" value="${esc(state.query)}"><kbd>/</kbd></label></div>
    <div class="table-tools"><div class="filters" aria-label="价格类别">${Object.entries(categories).map(([k,label])=>`<button data-filter="${k}" class="${state.filter===k ? "active" : ""}">${k==="SAVED" ? icon("star") : ""}${label}<span>${k==="ALL" ? state.data.metrics.length : k==="SAVED" ? state.data.metrics.filter(m=>state.favorites.has(m.id)).length : state.data.metrics.filter(m=>m.category===k).length}</span></button>`).join("")}</div><span class="table-meta">独立口径 · 原始币种 USD</span></div>
    <div class="table-wrap"><table class="price-table"><thead><tr><th aria-label="关注"></th><th>品种 / 规格</th><th class="num"><button data-sort="price">最新价格 ${state.sort==="price" ? (state.descending ? "↓" : "↑") : "↕"}</button></th><th class="num"><button data-sort="change" title="来自供应商的最新时段或周报价变化，并非本地计算的日涨跌">来源期变动 ${state.sort==="change" ? (state.descending ? "↓" : "↑") : "↕"}</button></th><th class="num">7 日变化</th><th class="num">30 日变化</th><th>数据来源</th><th class="num">报价日期</th></tr></thead><tbody id="price-rows">${tableRows()}</tbody></table></div>
    <div class="table-footer"><span id="table-count">${tableCount()}</span>${state.page==="overview" ? `<button class="text-btn" data-page="prices">查看全部品种 ${icon("arrow")}</button>` : `<a class="text-btn" href="${exportUrl()}" download>${icon("download")}导出完整历史</a>`}</div></section>`;
}
function tableCount() { const count = filteredMetrics().length; return `${state.page==="overview" ? `显示 ${Math.min(8,count)} / ${count} 项` : `共 ${count} 项`} · “—” 表示缺少可比记录`; }

function sourcesPage() {
  return `<section class="source-list">${state.data.sources.map(s=>`<article class="source-row"><div><div class="source-name">${esc(s.name)}</div><a class="text-btn" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">访问公开来源 ${icon("external")}</a></div><div><p>${esc(s.description)}</p><p>${s.id==="dramexchange" ? "保留来源均价、高低价、变动与报价时间。历史从首次采集开始；同一报价重复读取不新增记录。" : `${s.metric_count} 个独立配置逐项记录。计价为 USD / GPU·小时；挂牌价不表示即时库存、成交价或 GPU 硬件售价。`}</p><div class="source-metadata"><span><strong>${s.metric_count}</strong> 个品种</span><span>${s.cadence}</span><span>检查间隔 <strong>6 小时</strong></span></div></div>
      <div class="source-status"><span class="tag ${s.latest_run?.status==="ok" ? "lime" : "amber"}"><i class="dot ${s.latest_run?.status==="ok" ? "" : "warn"}"></i>${s.latest_run?.status==="ok" ? "最近读取成功" : s.latest_run ? "采集失败" : "等待采集"}</span><p>${s.last_success ? fmtDate(s.last_success,true) : "暂无成功记录"}</p></div></article>`).join("")}
    <article class="source-row"><div><div class="source-name">HBM / 合约价</div><span class="tag">尚未接入自动报价</span></div><div><p>当前未发现已核实、可直接接入的公开连续报价源。可在供需观察页记录厂商财报中的 ASP 与 bit 出货量变化。</p><div class="source-metadata"><span>无报价时保持空缺</span><span>不将新闻预测录入价格历史</span></div></div><div class="source-status"><button class="text-btn" data-page="supply">财报记录 ${icon("arrow")}</button></div></article></section>
    <section class="subsection"><h2>历史如何积累</h2><div class="method-grid"><article class="method-item"><div class="method-num">01 / OBSERVE</div><h3>记录两个时间</h3><p>采集时间回答“何时看到”，来源时间回答“何时报价”。今天看到的旧报价不会被回填为过去采集的数据。</p></article><article class="method-item"><div class="method-num">02 / ARCHIVE</div><h3>保留真实样本</h3><p>内存按来源时间和报价内容去重；未披露更新时间的 GPU 挂牌价按 UTC 日保存观察。采集失败不写零、不填充缺失值。</p></article><article class="method-item"><div class="method-num">03 / COMPARE</div><h3>有基准才算涨跌</h3><p>7 / 30 日变化只使用目标日期之前、相差不超过 3 天的实测基准。缺少基准显示“—”。起点 100 使用当前所选窗口首笔价格。</p></article></div></section>
    <div class="note"><strong>运行方式：</strong>${state.data.read_only ? "服务在线期间每 6 小时检查一次；历史数据保存在服务器，CSV 可随时下载。" : "后台服务存活时，每 6 小时检查一次。电脑关机或休眠期间无法采集，恢复后检查到期任务。数据保存在项目 data/prices.sqlite3；原始页面按内容哈希压缩存档在 data/raw/。CSV 可随时导出。"}</div>
    <section class="subsection"><div class="section-heading"><h2>最近采集日志</h2><span class="muted tiny">最多显示 12 条</span></div><div class="log-list">${state.data.runs.slice(0,12).map(r=>`<div class="log-row"><span class="log-time">${fmtDate(r.finished_at,true)}</span><span>${esc(state.data.sources.find(s=>s.id===r.source)?.name)}</span><span class="log-message ${r.status==="error" ? "warn" : ""}">${r.status==="ok" ? "✓" : "!"} ${esc(r.message)}</span></div>`).join("") || `<p class="muted">暂无采集记录</p>`}</div></section>`;
}
function supplyPage() {
  const dram = state.data.metrics.filter(m=>m.category==="DRAM" && m.latest?.source_change != null);
  const up = dram.filter(m=>m.latest.source_change>0).length, down=dram.filter(m=>m.latest.source_change<0).length, flat=dram.length-up-down;
  const hs = headlineMetrics(), ratio = hs[0] && hs[1] ? hs[1].latest.price / hs[0].latest.price : null;
  const sameDate = hs[0] && hs[1] && hs[0].latest.published_at===hs[1].latest.published_at;
  return `<section class="supply-summary"><article class="supply-block"><h2>DRAM 报价广度 <span class="tag">来源最新时段</span></h2><div class="supply-value">${dram.length ? Math.round(up/dram.length*100) : "—"}<small>% 的已跟踪 DRAM 品种上涨</small></div><div class="breadth-bar">${[[up,"var(--accent)"],[flat,"#56635a"],[down,"var(--red)"]].map(([n,c])=>n ? `<span style="flex:${n};background:${c}"></span>` : "").join("")}</div><div class="breadth-legend"><span class="up">上涨 ${up}</span><span class="muted">持平 ${flat}</span><span class="down">下跌 ${down}</span></div><p>只描述本页 ${dram.length} 个 DRAM 规格的报价方向，包含 eTT；不按交易量加权，不能代表整个内存市场。来源日期：${fmtDate(dram[0]?.latest?.published_at,false,true)}。</p></article>
    <article class="supply-block"><h2>DDR4 / DDR5 价格比 <span class="tag">同为 16Gb 颗粒</span></h2><div class="supply-value">${ratio && sameDate ? ratio.toFixed(2) : "—"}<small>×</small></div><p>DDR4 16Gb 3200 均价 ÷ DDR5 16Gb 4800/5600 均价。同日来源报价才计算。比值反映两种规格的相对定价；规格、供货与退产节奏不同，不能单独归因于 AI 需求。</p></article></section>
    <section><div class="research-intro"><div><h2>厂商出货与 ASP</h2><p>记录财报披露的 bit 出货量和均价变化，与价格序列交叉验证。</p></div>${state.data.read_only ? "" : `<button class="btn" data-action="research">${icon("plus")}添加记录</button>`}</div>
      <div class="ir-links"><a class="ir-link" href="https://investors.micron.com/quarterly-results" target="_blank" rel="noopener noreferrer">Micron 财报 ${icon("external")}</a><a class="ir-link" href="https://www.skhynix.com/ir/UI-FR-IR01/" target="_blank" rel="noopener noreferrer">SK hynix IR ${icon("external")}</a><a class="ir-link" href="https://www.samsung.com/global/ir/financial-information/earnings-release/" target="_blank" rel="noopener noreferrer">Samsung 财报 ${icon("external")}</a></div>
      ${state.data.research.length ? `<div class="research-table"><table><thead><tr><th>公司 / 财季</th><th>指标</th><th>环比</th><th>记录说明</th><th>来源</th><th></th></tr></thead><tbody>${state.data.research.map(r=>`<tr><td>${esc(r.company)}<span class="metric-sub">${esc(r.period)}</span></td><td>${esc(r.metric)}</td><td class="mono ${changeClass(r.value)}">${pct(r.value)}</td><td><span class="research-note">${esc(r.note) || "—"}</span><span class="metric-sub">手动录入 · ${fmtDate(r.created_at)}</span></td><td><a href="${esc(r.source_url)}" target="_blank" rel="noopener noreferrer">财报 ↗</a></td><td>${state.data.read_only ? "" : `<button class="icon-btn" data-delete-research="${r.id}" aria-label="删除 ${esc(r.company)} ${esc(r.period)} 记录">${icon("trash")}</button>`}</td></tr>`).join("")}</tbody></table></div>` : `<div class="research-empty">还没有厂商披露记录<small>从官方财报添加数据；出货量保持空缺，直到有可核实的披露。</small></div>`}
    </section><div class="note"><strong>价格 ≠ 出货量。</strong>价格同时受需求、减产、库存与产品组合影响。出货量优先跟踪 DRAM / NAND 的 bit shipments，ASP 优先采用同公司同口径环比；各公司财季不完全一致。财报只给区间或 “mid-teens” 时，请在备注保留原文并标明录入值是估计。</div>
    <div class="readmore-grid"><article><div class="eyebrow">MEMORY</div><h3>现货、合约与模组分别观察</h3><p>颗粒现货不等于服务器内存合约价。日度报价适合看边际变化，模组与季度 ASP 可补充观察产品组合。</p></article><article><div class="eyebrow">COMPUTE</div><h3>固定配置比较 GPU 租赁价</h3><p>同一型号、显存和实例规模的挂牌价格才可前后比较。租赁价格不能替代库存、利用率或硬件出货量。</p></article><article><div class="eyebrow">COVERAGE</div><h3>HBM 与实际出货量待补齐</h3><p>当前自动采集覆盖公开现货与租赁挂牌价。HBM 合约、订单及厂商实际出货量需要进一步核对披露。</p></article></div>`;
}

function render() {
  if (!state.data) {
    $("#app").innerHTML = `<div class="boot"><span class="brand-mark">S</span><p>${state.loadError ? "暂时无法连接本地价格服务" : "正在读取价格档案…"}</p>${state.loadError ? `<button class="btn" data-action="retry">重新连接</button><p class="tiny muted">${esc(state.loadError)}</p>` : ""}</div>`;
    i18n.localize($("#app"), state.language);
    return;
  }
  const failures = state.data.sources.filter(s=>s.latest_run?.status==="error");
  let content;
  if (state.page === "sources") content=sourcesPage();
  else if (state.page === "supply") content=supplyPage();
  else if (!state.data.metrics.length) content=`<div class="empty-state"><h3>从第一笔真实报价开始</h3><p>点击“采集数据”读取公开价格并建立自己的历史库。没有成功读取的数据会保留空缺。</p><button class="btn primary" data-action="collect">${icon("refresh")}采集公开报价</button></div>`;
  else if (state.page === "prices") content=priceTable();
  else content=compositeSection()+`<div class="analysis-layout">${chartSection()}${archivePanel()}</div>`+priceTable();
  $("#app").innerHTML=sidebar()+`<div class="shell"><header class="topbar"><div class="breadcrumb"><button class="icon-btn mobile-menu" data-action="menu" aria-label="打开导航">${icon("menu")}</button><span>工作空间</span><span class="sep">/</span><strong>${pages[state.page][0]}</strong></div><div class="topbar-right"><span class="topbar-date mono">${todayLabel()}</span><div class="language-switch" role="group" aria-label="${state.language === "en" ? "Language" : "语言"}"><button type="button" data-language="en" aria-pressed="${state.language === "en"}" class="${state.language === "en" ? "active" : ""}">ENG</button><button type="button" data-language="zh" aria-pressed="${state.language === "zh"}" class="${state.language === "zh" ? "active" : ""}">CN</button></div><span class="local-pill"><i class="dot"></i>${state.data?.read_only ? "云端数据库" : "本地数据库"}</span></div></header>
    <main class="workspace">${heading()}${state.loadError ? `<div class="error-banner">连接中断，正在显示上次读取的数据。<button class="text-btn" data-action="retry">重试</button></div>` : ""}${failures.length ? `<div class="error-banner"><span>${failures.map(s=>esc(s.name)).join("、")} 最近采集失败，已保留历史记录。</span><button class="text-btn" data-page="sources">查看日志 ${icon("arrow")}</button></div>` : ""}${content}
    <footer class="main-footer"><span>${icon("database")}公开来源 · 真实快照 · 无模拟历史</span><span>SILICON WATCH <span class="mono">/</span> 价格信号需要结合出货与库存验证</span></footer></main></div>`;
  i18n.localize($("#app"), state.language);
}

function openDetail(id) {
  state.detailSelected=id;
  const m=metric(id); if(!m)return;
  const p=m.latest;
  const dialog=$("#detail-dialog");
  dialog.innerHTML=`<div class="dialog-head"><div><div class="eyebrow">${categories[m.category]} / PRICE HISTORY</div><h2>${esc(m.name)}</h2><p>${esc(m.variant || m.basis)} · USD / ${units[m.unit]} · ${m.history.length} 条存档</p></div><button class="icon-btn" data-close-dialog="detail-dialog" aria-label="关闭价格详情">${icon("close")}</button></div>
    <div class="dialog-body"><div class="detail-price"><strong>${money(p.price,m.category==="GPU" ? 2 : 3)}</strong>${change(p.source_change)}<span>${p.change_period==="weekly" ? "来源周变动" : p.change_period ? "来源期变动" : "按需挂牌价"}</span></div>
    <div class="chart-toolbar">${periodControls()}<div class="segmented" aria-label="图表单位"><button data-normalized="false" class="${!state.normalized ? "active" : ""}">USD</button><button data-normalized="true" class="${state.normalized ? "active" : ""}">起点 100</button></div></div><div class="chart">${historyChart(m,{detail:true})}</div>
    <div class="chart-note">${icon("info")}横轴为实际采集日期。未采集的历史保持空缺，连线只连接已有观察。</div>
    <dl class="detail-meta"><div><dt>来源报价时间（UTC+8）</dt><dd>${p.published_at ? fmtDate(p.published_at,true,true) : "来源未披露 · 按采集日留档"}${m.stale ? " · 报价较旧" : ""}</dd></div><div><dt>最近成功读取（本地时间）</dt><dd>${fmtDate(m.last_seen,true)}</dd></div><div><dt>来源 / 报价口径</dt><dd><a href="${esc(m.source_url)}" target="_blank" rel="noopener noreferrer">${esc(state.data.sources.find(s=>s.id===m.source)?.name)} ↗</a> · ${esc(m.basis)}</dd></div><div><dt>${p.low!=null ? "来源当前区间" : "配置"}</dt><dd>${p.low!=null ? money(p.low)+" — "+money(p.high) : esc(m.variant)+" · 税前 / 每 GPU·时"}</dd></div></dl>
    <div class="section-heading"><h2>最近存档 <small>${Math.min(m.history.length,10)}</small></h2><span class="tiny muted">采集时间 / 价格</span></div><div class="detail-history">${m.history.slice(-10).reverse().map(h=>`<div class="detail-history-row"><span>${fmtDate(h.observed_at,true)}</span><span>${money(h.price)}</span></div>`).join("")}</div>
    <div class="dialog-actions"><button class="btn" data-detail-favorite="${id}">${icon("star")}${state.favorites.has(id) ? "取消关注" : "加入关注"}</button><a class="btn primary" href="${exportUrl({metric:id})}" download>${icon("download")}导出该品种历史</a></div></div>`;
  i18n.localize(dialog, state.language);
  if(!dialog.open)dialog.showModal();
}
function openResearch() {
  const dialog=$("#research-dialog");
  dialog.innerHTML=`<div class="dialog-head"><div><div class="eyebrow">COMPANY DISCLOSURE</div><h2>添加厂商披露记录</h2><p>按原始财季与披露口径保存，所有记录标注为手动录入。</p></div><button class="icon-btn" data-close-dialog="research-dialog" aria-label="关闭记录表单">${icon("close")}</button></div><div class="dialog-body"><form id="research-form" class="research-form"><label>公司<select name="company"><option>Micron</option><option>SK hynix</option><option>Samsung</option></select></label><label>财报季度<input name="period" required placeholder="FY2026 Q4" pattern="(?:FY)?20[0-9]{2} Q[1-4]" maxlength="12"></label><label>指标<select name="metric"><option value="DRAM bit 出货量 QoQ">DRAM bit 出货量 QoQ</option><option value="NAND bit 出货量 QoQ">NAND bit 出货量 QoQ</option><option value="DRAM ASP QoQ">DRAM ASP QoQ</option><option value="NAND ASP QoQ">NAND ASP QoQ</option></select></label><label>环比变化（%）<input name="value" required type="number" step="0.01" min="-100" max="10000" placeholder="如 12.5 或 -5"></label><label class="full">官方财报 / 披露链接<input name="source_url" required type="url" pattern="https://.*" placeholder="https://…" maxlength="1000"></label><label class="full">原文与备注<textarea name="note" maxlength="1000" placeholder="建议记录原文、比较口径；区间或估计值请明确标注。"></textarea></label><p class="form-help full">财报仅披露区间时，不要把估计值当作精确出货量。</p><p class="form-error full" id="research-error" role="alert"></p><div class="dialog-actions full"><button type="button" class="btn" data-close-dialog="research-dialog">取消</button><button type="submit" class="btn primary">保存记录</button></div></form></div>`;
  i18n.localize(dialog, state.language);
  dialog.showModal();
}

async function collect() {
  if(state.busy)return;
  state.busy=true;render();
  try {
    const before=state.data.runs[0]?.id || 0;
    await api("/api/collect",{method:"POST",headers:{"Content-Type":"application/json"},body:"{}"});
    toast("正在检查公开报价；5 分钟内的重复请求会使用已存档数据。");
    let data;
    for(let i=0;i<50;i++) {
      await new Promise(r=>setTimeout(r,1000));
      data=await load({silent:true});
      if(data && !data.collector.running)break;
    }
    const newRuns=data?.runs.filter(r=>r.id>before) || [];
    if(newRuns.some(r=>r.status==="error"))toast("部分来源读取失败，已有价格保留；详情见采集日志。");
    else if(newRuns.length)toast(`采集完成，新增 ${newRuns.reduce((s,r)=>s+r.rows_added,0)} 条价格记录。`);
    else if(data?.collector.running)toast("采集仍在后台运行，可在数据与采集页查看。");
    else toast("最近已检查过报价；当前展示已存档数据。");
  }catch(e){toast("采集请求失败："+e.message);}finally{state.busy=false;render();}
}

document.addEventListener("click",async e=>{
  const button=e.target.closest("button,a,[data-detail],[data-action]");if(!button)return;
  if(button.dataset.language){state.language=button.dataset.language;try{localStorage.setItem("silicon-language",state.language);}catch{}$("#toast").classList.remove("visible");render();if($("#detail-dialog").open)openDetail(state.detailSelected);if($("#research-dialog").open){$("#research-dialog").close();openResearch();}return;}
  if(button.dataset.page){e.preventDefault();nav(button.dataset.page);return;}
  if(button.dataset.favorite){e.stopPropagation();saveFavorite(button.dataset.favorite);render();return;}
  if(button.dataset.detailFavorite){saveFavorite(button.dataset.detailFavorite);openDetail(button.dataset.detailFavorite);render();return;}
  if(button.dataset.detail){openDetail(button.dataset.detail);return;}
  if(button.dataset.select){state.selected=button.dataset.select;state.chartCategory=metric(state.selected).category;state.mode="history";render();return;}
  if(button.dataset.filter){state.filter=button.dataset.filter;render();return;}
  if(button.dataset.mode){state.mode=button.dataset.mode;render();return;}
  if(button.dataset.period!==undefined){const scope=button.dataset.periodScope||"detail",p=Number(button.dataset.period);if(scope==="index"){state.indexPeriod=p;render();}else if(scope==="trend"){state.trendPeriod=p;render();}else{state.period=p;openDetail(state.detailSelected);}return;}
  if(button.dataset.normalized!==undefined){state.normalized=button.dataset.normalized==="true";openDetail(state.detailSelected);return;}
  if(button.dataset.mainUnit){state.trendNormalized=button.dataset.mainUnit==="normalized";render();return;}
  if(button.dataset.sort){state.descending=state.sort===button.dataset.sort ? !state.descending : true;state.sort=button.dataset.sort;render();return;}
  if(button.dataset.closeDialog){$("#"+button.dataset.closeDialog).close();return;}
  if(button.dataset.deleteResearch){
    try{await api(`/api/research/${button.dataset.deleteResearch}/delete`,{method:"POST",headers:{"Content-Type":"application/json"},body:"{}"});await load();toast("记录已删除");}catch(err){toast(err.message);}return;
  }
  switch(button.dataset.action){
    case "collect":collect();break;
    case "retry":load();break;
    case "saved":nav("prices","SAVED");break;
    case "menu":state.menu=!state.menu;$(".sidebar").classList.toggle("open",state.menu);$(".mobile-overlay").classList.toggle("visible",state.menu);break;
    case "research":openResearch();break;
  }
});
document.addEventListener("input",e=>{
  if(e.target.id==="price-search") {state.query=e.target.value;$("#price-rows").innerHTML=tableRows();$("#table-count").textContent=tableCount();i18n.localize($("#price-rows"),state.language);i18n.localize($("#table-count"),state.language);}
});
document.addEventListener("change",e=>{
  if(e.target.id==="chart-category"){state.chartCategory=e.target.value;render();}
  if(e.target.id==="history-metric"){state.selected=e.target.value;render();}
});
document.addEventListener("keydown",e=>{
  if(e.key==="/" && !["INPUT","TEXTAREA","SELECT"].includes(document.activeElement.tagName) && !$("dialog[open]")){e.preventDefault();$("#price-search")?.focus();}
  if((e.key==="Enter" || e.key===" ") && e.target.matches(".range-row")){e.preventDefault();openDetail(e.target.dataset.detail);}
});
document.addEventListener("submit",async e=>{
  if(e.target.id!=="research-form")return;
  e.preventDefault();const form=e.target, submit=$("button[type=submit]",form);submit.disabled=true;
  try{await api("/api/research",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(Object.fromEntries(new FormData(form)))});$("#research-dialog").close();await load();toast("财报记录已保存到本地数据库");}
  catch(err){$("#research-error").textContent=err.message;i18n.localize($("#research-error"),state.language);}finally{submit.disabled=false;}
});
function showPoint(target) {
  if(!target.matches(".history-point"))return;
  const chart=target.closest(".chart"),p=JSON.parse(target.dataset.point);
  $(".chart-tooltip",chart)?.remove();
  const el=document.createElement("div");el.className="chart-tooltip";
  el.innerHTML=`采集 ${fmtDate(p.time,true)}<strong>${p.index ? p.price.toFixed(2)+" 点" : money(p.price)}</strong>${p.normalized ? `归一值 ${p.plotted.toFixed(2)} · ` : ""}${p.published ? "来源 "+fmtDate(p.published,true,true)+" UTC+8" : "来源未披露报价时间"}`;
  chart.append(el);
  i18n.localize(el,state.language);
}
document.addEventListener("mouseover",e=>showPoint(e.target));
document.addEventListener("focusin",e=>showPoint(e.target));
document.addEventListener("mouseout",e=>{if(e.target.matches(".history-point"))$(".chart-tooltip",e.target.closest(".chart"))?.remove();});
document.addEventListener("focusout",e=>{if(e.target.matches(".history-point"))$(".chart-tooltip",e.target.closest(".chart"))?.remove();});
document.querySelectorAll("dialog").forEach(d=>d.addEventListener("click",e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();}}));
window.addEventListener("hashchange",()=>{const page=location.hash.slice(1);if(pages[page])nav(page);});
let mobileLayout = window.innerWidth <= 700;
window.addEventListener("resize",()=>{const next=window.innerWidth<=700;if(next!==mobileLayout&&state.data){mobileLayout=next;render();if($("#detail-dialog").open)openDetail(state.detailSelected);}});
setInterval(async()=>{if(document.visibilityState!=="visible"||state.busy||$("dialog[open]")||document.activeElement.tagName==="INPUT")return;await load();},60000);
load();
