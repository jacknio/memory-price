"use strict";

// The API and CSV retain their original source language. This dictionary only
// changes visible UI text, so switching languages never changes stored data.
const english = {
  "云端数据库":"Cloud Database", "历史数据保存在服务器":"History stored on server",
  "服务在线期间每 6 小时检查一次；历史数据保存在服务器，CSV 可随时下载。":"Checks every six hours while the service is online. History is stored on the server; CSV downloads are always available.",
  "芯片价格观察":"CHIP PRICE MONITOR",
  "工作空间":"WORKSPACE", "我的研究":"MY RESEARCH", "个人研究空间":"PERSONAL RESEARCH",
  "市场总览":"Market Overview", "价格清单":"Price Monitor", "供需观察":"Supply & Demand",
  "数据与采集":"Data & Sources", "我的关注":"Watchlist", "关注品种":"Watched Products",
  "全部价格":"All Prices", "全部":"All", "内存模组":"Memory Modules", "显存":"Graphics Memory",
  "GPU 算力":"GPU Compute", "关注":"Watchlist", "本地数据库":"Local Database",
  "自动采集已启用":"Auto collection on", "自动采集未启用":"Auto collection off",
  "每 6 小时检查一次":"Checks every 6 hours", "历史数据保存在本机":"History stored locally",
  "跟踪内存与算力价格，积累自己的市场时间序列。":"Track memory and compute prices and build your own market history.",
  "统一查看规格、报价口径与采集历史。":"Compare specifications, quote basis, and collection history in one place.",
  "把价格信号与厂商披露的出货量放在一起看。":"Compare price signals with shipment data disclosed by manufacturers.",
  "公开报价、采集状态与每一条记录的来源。":"Public quotes, collection status, and the source of each record.",
  "最近采集":"Last collected", "尚未采集":"Not collected yet", "导出 CSV":"Export CSV",
  "采集中…":"Collecting…", "采集数据":"Collect Data", "采集公开报价":"Collect Public Quotes",
  "查看":"View", "历史":"History", "导出":"Export", "来源":"Source",
  "来源周变动":"Source weekly change", "来源期变动":"Source period change",
  "变动未披露":"Change not disclosed", "按需挂牌价":"On demand list price",
  "Lambda · 单 GPU 实例":"Lambda · single GPU instance", "单 GPU 实例":"single GPU instance",
  "GPU 实例":"GPU instance",
  "内存综合价格指数":"Memory Composite Price Index", "等待完整成分":"Waiting for all components",
  "来源报价较旧":"Source quote is old", "采集待更新":"Collection overdue", "成分完整":"All components available",
  "指数服务正在更新，请稍后刷新页面。":"The index is updating. Refresh the page shortly.",
  "较基期":"vs. base", "4 个 DRAM 规格 · 各占 25%":"4 DRAM products · 25% each",
  "首次完整采样 = 100":"First complete sample = 100", "基准采集日":"Base collection date",
  "当前来源日期":"Current source date", "待建立":"Pending",
  "等权指数":"equal weight index", "个有效观察点":"valid observations", "指数 CSV":"Index CSV",
  "较上一观察期":"Since previous observation", "7 日变化":"7 day change", "30 日变化":"30 day change",
  "同一期成分覆盖":"Same period coverage", "成分与计算方法":"Components & Method",
  "自定义研究指数 · 非出货量加权":"Custom research index · not weighted by shipments",
  "固定成分与固定基期，只在 4 个成分都有同一来源时点的报价时生成指数。缺失或日期不一致时保留上一有效点，不重新分配权重；新增品种不会改变本版指数。DDR3 也在篮子中，指数描述此篮子的现货价格变化。":"The index uses fixed components and a fixed base. A new point is calculated only when all four components have quotes from the same source period. Missing or mismatched dates keep the last valid point; weights are never redistributed. New products do not change this index. DDR3 is included, so it tracks spot prices for this specific basket.",
  "固定成分":"Fixed component", "权重":"Weight", "基期均价":"Base average", "相对基期":"Relative to base",
  "NAND、eTT、模组、显存、HBM 与 GPU 不计入这个 DRAM 指数。价格变化不能直接解释为 AI 需求或出货量变化。":"NAND, eTT, modules, graphics memory, HBM, and GPUs are excluded from this DRAM index. Price changes alone do not establish changes in AI demand or shipments.",
  "当前成分不完整或来源日期不同，等待同一期完整报价；显示的是最近有效指数。":"Components are missing or source dates differ. The latest valid index is shown until complete quotes from one period arrive.",
  "此类别尚无报价":"No quotes in this category", "尚未采集到历史":"No history collected yet",
  "此区间没有采集记录。":"No collection records in this period.", "查看全部历史":"View all history",
  "基准点已建立":"Base point established", "第一笔报价，已存档":"First quote archived",
  "首笔指数为 100 · 后续完整报价形成走势":"The first index value is 100 · later complete quotes form a trend",
  "正在积累真实历史 · 新报价出现后形成曲线":"Building real history · new quotes will form the curve",
  "价格走势图":"Price Trends", "图表模式":"Chart mode", "历史走势":"History", "报价区间":"Quote Range",
  "选择图表类别":"Select chart category", "选择历史指标":"Select history metric",
  "现货报价":"Spot quote", "低价—高价":"Low–high", "挂牌价":"List price", "均价":"Average",
  "实际价格":"Actual price", "起点 100":"Base 100", "图表单位":"Chart units",
  "走势图单位":"Chart units", "历史时间范围":"History range",
  "每 GPU 每小时税前挂牌价；固定单 GPU 实例，不代表硬件售价或实际利用率。":"Pre tax list price per GPU hour for a single GPU instance. It does not represent hardware cost or actual utilization.",
  "当前来源报价区间，不是历史波动区间。点击品种查看采集历史；不同规格分别记录。":"This is the current quoted range, not historical volatility. Select a product to view its history; specifications are tracked separately.",
  "横轴为实际采集时间。只绘制存档点，连线不代表期间每天都有报价；来源时间单独保留。":"The x axis shows actual collection times. Lines connect archived points and do not imply daily quotes. Source timestamps are stored separately.",
  "横轴为实际采集日期。未采集的历史保持空缺，连线只连接已有观察。":"The x axis shows actual collection dates. Missing history stays empty; lines connect only recorded observations.",
  "自己的价格历史":"Your Price History", "个采样日":"sample days", "条真实记录":"real records",
  "个价格序列":"price series", "最近14天的真实采集覆盖":"Real collection coverage over the past 14 days",
  "有采集记录":"Collected", "无采集记录":"No collection", "从今天开始留档":"Start archiving today",
  "等待首笔采集":"Waiting for first collection", "持续积累价格序列":"Build a price series",
  "新报价去重保存，原始页面可追溯":"New quotes are deduplicated; source pages are archived",
  "7 日 / 30 日变化":"7 / 30 day change", "拥有对应基准日后自动计算":"Calculated when baseline observations are available",
  "下次检查":"Next check", "点击价格行左侧的星标，添加关注品种。":"Select the star beside a price to add it to your watchlist.",
  "没有匹配的品种，试试其他关键词。":"No matching products. Try another search.",
  "周报价":"Weekly quote", "交易时段":"Trading session", "未披露":"Not disclosed",
  "NAND 晶圆报价 · USD / die":"NAND wafer quote · USD / die",
  "现货均价":"Spot average", "按需挂牌价（税前）":"On demand list price (pre tax)",
  "来源日期 · UTC+8":"Source date · UTC+8", "读取日期 · 本地":"Read date · local",
  "超过24小时未成功读取此品种":"This product has not been read successfully for over 24 hours",
  "相对7天前实际采集记录；缺少基准则不计算":"Compared with a real observation 7 days earlier; unavailable without a baseline",
  "相对30天前实际采集记录；缺少基准则不计算":"Compared with a real observation 30 days earlier; unavailable without a baseline",
  "独立口径 · 原始币种 USD":"Separate quote bases · original currency USD",
  "搜索型号、规格…":"Search model or specification…", "搜索型号、规格":"Search model or specification",
  "价格类别":"Price categories", "品种 / 规格":"Product / Specification", "最新价格":"Latest Price",
  "来源期变动":"Source Change", "数据来源":"Data Source", "报价日期":"Quote Date",
  "来自供应商的最新时段或周报价变化，并非本地计算的日涨跌":"Latest session or weekly change from the supplier, not a locally calculated daily change",
  "查看全部品种":"View All Products", "导出完整历史":"Export Full History",
  "表示缺少可比记录":"means no comparable record", "显示":"Showing", "共":"Total", "项":"items",
  "访问公开来源":"Visit Public Source", "保留来源均价、高低价、变动与报价时间。历史从首次采集开始；同一报价重复读取不新增记录。":"Stores the source average, high, low, change, and quote time. History starts at the first collection; rereading an unchanged quote adds no new record.",
  "个独立配置逐项记录。计价为 USD / GPU·小时；挂牌价不表示即时库存、成交价或 GPU 硬件售价。":"independent configurations are tracked separately. Prices are USD per GPU hour. List prices do not indicate live inventory, transaction prices, or GPU hardware prices.",
  "个品种":"products", "检查间隔":"Check interval", "6 小时":"6 hours",
  "最近读取成功":"Last read succeeded", "采集失败":"Collection failed", "等待采集":"Waiting for collection",
  "暂无成功记录":"No successful reads", "HBM / 合约价":"HBM / Contract Prices",
  "尚未接入自动报价":"No automatic feed", "当前未发现已核实、可直接接入的公开连续报价源。可在供需观察页记录厂商财报中的 ASP 与 bit 出货量变化。":"No verified public continuous quote feed is currently available. Record ASP and bit shipment changes from company reports on the Supply & Demand page.",
  "无报价时保持空缺":"Leave unavailable quotes blank", "不将新闻预测录入价格历史":"Do not add news forecasts to price history",
  "财报记录":"Financial Reports", "历史如何积累":"How History Builds", "记录两个时间":"Track Two Times",
  "采集时间回答“何时看到”，来源时间回答“何时报价”。今天看到的旧报价不会被回填为过去采集的数据。":"Collection time records when a quote was seen; source time records when it was issued. An old quote seen today is never backfilled as a past observation.",
  "保留真实样本":"Keep Real Samples", "内存按来源时间和报价内容去重；未披露更新时间的 GPU 挂牌价按 UTC 日保存观察。采集失败不写零、不填充缺失值。":"Memory quotes are deduplicated by source time and content. GPU list prices without a publication time are sampled by UTC day. Failed collections never write zero or fill gaps.",
  "有基准才算涨跌":"Changes Need a Baseline", "7 / 30 日变化只使用目标日期之前、相差不超过 3 天的实测基准。缺少基准显示“—”。起点 100 使用当前所选窗口首笔价格。":"7 and 30 day changes use only measured baselines before the target date and within three days of it. Without a baseline, a dash is shown. Base 100 uses the first price in the selected window.",
  "运行方式：":"How it runs:", "后台服务存活时，每 6 小时检查一次。电脑关机或休眠期间无法采集，恢复后检查到期任务。数据保存在项目 data/prices.sqlite3；原始页面按内容哈希压缩存档在 data/raw/。CSV 可随时导出。":"The background service checks every six hours while running. It cannot collect when the computer is off or asleep; overdue checks run after it wakes. Data is stored in data/prices.sqlite3 and source pages are compressed in data/raw/. CSV export is always available.",
  "最近采集日志":"Recent Collection Log", "最多显示 12 条":"Up to 12 entries", "暂无采集记录":"No collection records",
  "DRAM 报价广度":"DRAM Quote Breadth", "来源最新时段":"Latest source period",
  "% 的已跟踪 DRAM 品种上涨":"% of tracked DRAM products rose", "上涨":"Up", "持平":"Flat", "下跌":"Down",
  "只描述本页":"Only describes the quote direction of", "个 DRAM 规格的报价方向，包含 eTT；不按交易量加权，不能代表整个内存市场。来源日期：":"DRAM products shown here, including eTT. It is not volume weighted and does not represent the entire memory market. Source date: ",
  "DDR4 / DDR5 价格比":"DDR4 / DDR5 Price Ratio", "同为 16Gb 颗粒":"Both 16Gb chips",
  "DDR4 16Gb 3200 均价 ÷ DDR5 16Gb 4800/5600 均价。同日来源报价才计算。比值反映两种规格的相对定价；规格、供货与退产节奏不同，不能单独归因于 AI 需求。":"DDR4 16Gb 3200 average divided by DDR5 16Gb 4800/5600 average. Calculated only from quotes dated the same day. The ratio shows relative pricing; differences in specifications, supply, and phaseout schedules prevent attributing it solely to AI demand.",
  "厂商出货与 ASP":"Manufacturer Shipments & ASP", "记录财报披露的 bit 出货量和均价变化，与价格序列交叉验证。":"Record changes in bit shipments and average selling prices reported in earnings releases to compare with price series.",
  "添加记录":"Add Record", "财报":"Earnings", "公司 / 财季":"Company / Fiscal Quarter",
  "指标":"Metric", "环比":"Quarter over Quarter", "记录说明":"Notes", "手动录入":"Manually entered",
  "还没有厂商披露记录":"No manufacturer disclosures yet", "从官方财报添加数据；出货量保持空缺，直到有可核实的披露。":"Add data from official earnings reports. Shipments remain blank until a verifiable disclosure is available.",
  "价格 ≠ 出货量。":"Price ≠ shipments.", "价格同时受需求、减产、库存与产品组合影响。出货量优先跟踪 DRAM / NAND 的 bit shipments，ASP 优先采用同公司同口径环比；各公司财季不完全一致。财报只给区间或 “mid-teens” 时，请在备注保留原文并标明录入值是估计。":"Prices also reflect demand, production cuts, inventory, and product mix. Track DRAM and NAND bit shipments, and compare ASP quarter over quarter using each company's own basis. Fiscal quarters differ. If a report gives a range or says “mid-teens,” keep that wording in the notes and mark entered values as estimates.",
  "现货、合约与模组分别观察":"Track Spot, Contract & Modules Separately", "颗粒现货不等于服务器内存合约价。日度报价适合看边际变化，模组与季度 ASP 可补充观察产品组合。":"Chip spot prices differ from server memory contract prices. Daily quotes show marginal changes; modules and quarterly ASP add product mix context.",
  "固定配置比较 GPU 租赁价":"Compare GPU Rental Prices by Configuration", "同一型号、显存和实例规模的挂牌价格才可前后比较。租赁价格不能替代库存、利用率或硬件出货量。":"Compare list prices only for the same GPU model, memory, and instance size. Rental prices do not measure inventory, utilization, or hardware shipments.",
  "HBM 与实际出货量待补齐":"HBM & Actual Shipments Pending", "当前自动采集覆盖公开现货与租赁挂牌价。HBM 合约、订单及厂商实际出货量需要进一步核对披露。":"Automatic collection currently covers public spot and rental list prices. HBM contracts, orders, and actual manufacturer shipments need further verified disclosures.",
  "暂时无法连接本地价格服务":"Cannot connect to the local price service", "正在读取价格档案…":"Loading price history…",
  "重新连接":"Reconnect", "从第一笔真实报价开始":"Start With the First Real Quote",
  "点击“采集数据”读取公开价格并建立自己的历史库。没有成功读取的数据会保留空缺。":"Select Collect Data to read public prices and start your own history. Unavailable data stays blank.",
  "打开导航":"Open navigation", "连接中断，正在显示上次读取的数据。":"Connection lost. Showing the last loaded data.",
  "重试":"Retry", "最近采集失败，已保留历史记录。":"Recent collection failed. Historical records were preserved.",
  "查看日志":"View Log", "公开来源 · 真实快照 · 无模拟历史":"Public sources · real snapshots · no simulated history",
  "价格信号需要结合出货与库存验证":"Price signals need shipment and inventory context",
  "条存档":"archived records", "关闭价格详情":"Close price details", "关闭记录表单":"Close record form",
  "来源报价时间（UTC+8）":"Source Quote Time (UTC+8)", "最近成功读取（本地时间）":"Last Successful Read (Local Time)",
  "来源 / 报价口径":"Source / Quote Basis", "来源当前区间":"Current Source Range", "配置":"Configuration",
  "来源未披露 · 按采集日留档":"Source time undisclosed · archived by collection date",
  "报价较旧":"Quote is old", "税前 / 每 GPU·时":"Pre tax / per GPU hour",
  "最近存档":"Recent Archive", "采集时间 / 价格":"Collection Time / Price",
  "取消关注":"Remove from Watchlist", "加入关注":"Add to Watchlist", "导出该品种历史":"Export Product History",
  "添加厂商披露记录":"Add Manufacturer Disclosure", "按原始财季与披露口径保存，所有记录标注为手动录入。":"Save the original fiscal period and disclosure basis. Every record is marked as manually entered.",
  "公司":"Company", "财报季度":"Fiscal Quarter", "DRAM bit 出货量 QoQ":"DRAM bit shipments QoQ",
  "NAND bit 出货量 QoQ":"NAND bit shipments QoQ", "环比变化（%）":"Quarterly Change (%)",
  "如 12.5 或 -5":"e.g. 12.5 or -5", "官方财报 / 披露链接":"Official Report / Disclosure Link",
  "原文与备注":"Source Text & Notes", "建议记录原文、比较口径；区间或估计值请明确标注。":"Keep source wording and comparison basis; clearly mark ranges or estimates.",
  "财报仅披露区间时，不要把估计值当作精确出货量。":"If a report gives only a range, do not present an estimate as an exact shipment figure.",
  "取消":"Cancel", "保存记录":"Save Record",
  "正在检查公开报价；5 分钟内的重复请求会使用已存档数据。":"Checking public quotes. Repeated requests within 5 minutes use archived data.",
  "部分来源读取失败，已有价格保留；详情见采集日志。":"Some sources failed. Existing prices were kept; see the collection log.",
  "采集完成，新增":"Collection complete, added", "条价格记录。":"price records.",
  "采集仍在后台运行，可在数据与采集页查看。":"Collection is still running in the background; check Data & Sources.",
  "最近已检查过报价；当前展示已存档数据。":"Quotes were checked recently; archived data is shown.",
  "采集请求失败：":"Collection request failed: ", "记录已删除":"Record deleted",
  "财报记录已保存到本地数据库":"Report record saved to the local database",
  "采集":"Collected", "归一值":"Normalized", "来源未披露报价时间":"Source quote time not disclosed",
  "仅允许本机访问":"Local access only", "接口不存在":"API endpoint not found",
  "不允许跨来源写入":"Cross origin writes are not allowed", "需要 application/json":"application/json is required",
  "记录过长或为空":"Record is too long or empty", "记录必须是对象":"Record must be an object",
  "请选择公司":"Select a company", "季度格式为 2026 Q3 或 FY2026 Q4":"Use a quarter such as 2026 Q3 or FY2026 Q4",
  "不支持的指标":"Unsupported metric", "请输入有效百分比":"Enter a valid percentage",
  "请输入 HTTPS 来源链接；备注最多 1000 字":"Enter an HTTPS source link; notes may contain up to 1,000 characters",
  "点":"points", "颗":"chip", "条":"module", "GPU·时":"GPU hour",
  "DRAM、NAND、模组与显存公开现货报价":"Public DRAM, NAND, module, and graphics memory spot quotes",
  "固定 GPU / 显存 / 实例规模的按需租赁挂牌价":"On demand rental list prices for fixed GPU, memory, and instance configurations",
  "日 / 周报价":"Daily / weekly quotes", "每日留档":"Archived daily",
  "读取":"Read", "个报价，新增":"quotes; added", "条记录":"records",
  "本期成分均价":"current component average", "基期成分均价":"base component average"
};

const replacements = Object.entries(english).sort((a, b) => b[0].length - a[0].length);
function translate(value) {
  let output = value;
  for (const [zh, en] of replacements) output = output.split(zh).join(en);
  return output;
}
function localize(root, language) {
  document.documentElement.lang = language === "en" ? "en" : "zh-CN";
  document.title = language === "en" ? "Silicon Watch · Chip Price Monitor" : "Silicon Watch · 芯片价格观察";
  const description = document.querySelector('meta[name="description"]');
  if (description) description.content = language === "en"
    ? "Track memory spot prices and GPU rental prices while building your own price history."
    : "追踪内存现货与 GPU 租赁价格，从今天开始积累自己的价格历史。";
  if (language !== "en" || !root) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    if (node.parentElement?.closest(".research-note")) continue;
    if (/\p{Script=Han}/u.test(node.nodeValue)) node.nodeValue = translate(node.nodeValue);
  }
  const elements = [root, ...root.querySelectorAll("*")];
  for (const el of elements) {
    for (const attr of ["aria-label", "title", "placeholder"]) {
      const value = el.getAttribute?.(attr);
      if (value && /\p{Script=Han}/u.test(value)) el.setAttribute(attr, translate(value));
    }
  }
}
window.i18n = {localize, translate};
