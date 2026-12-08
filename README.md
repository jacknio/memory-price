# Silicon Watch · 芯片价格观察

中文本地价格看板，读取真实公开报价，使用 SQLite 从首次运行开始积累历史。无需 Node.js、API key 或前端构建。

## 公司电脑直接打开（无需安装）

下载仓库根目录的 [`silicon-watch-offline.html`](silicon-watch-offline.html)：打开该文件的 GitHub 页面，点击 **Download raw file**，保存后双击，用 Chrome 或 Edge 打开。也可以用 **Code → Download ZIP**，解压后打开这个 HTML。

单个文件已内嵌样式、脚本和真实历史数据，不依赖网络、Python 或本地服务。支持价格搜索、类别筛选、排序、图表时间范围、品种详情、关注列表，以及全部/指数/单品种英文 CSV 下载。离线 HTML 仅提供英文界面，无语言切换；关注列表保存在当前浏览器允许的本地存储中。

这是固定离线快照，不自动采集或更新；页面显示生成时间，图表时间窗口也以该时间为准。来源链接需要联网打开。动态 Render 网站仍按原方式使用。

开发者更新离线文件：`python scripts/build_offline.py`（默认使用 `seed/prices.sqlite3`）；或用 `--database /path/to/prices.sqlite3` 指定数据库，然后提交重新生成的 HTML。

## 打开

当前电脑配置完成后访问 **http://localhost:8931**，或双击项目内的 `start.command`。

首次安装（Python 3.10+）：

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python server.py
```

默认仅监听 `127.0.0.1:8931`。可用 `--port 9000` 改端口。网页本身无需联网加载字体、脚本或图表库。

## 覆盖与口径

| 来源 | 已接入内容 | 单位 / 口径 |
| --- | --- | --- |
| [DRAMeXchange](https://www.dramexchange.com/) | DDR3/4/5、SLC/MLC NAND、TLC 晶圆、UDIMM/RDIMM、GDDR5/6 | 美元/颗、美元/die 或美元/条，来源现货均价、区间与变动 |
| [Lambda](https://lambda.ai/instances) | B200、H100、GH200、A100 等公开配置 | 美元/GPU·小时，税前按需挂牌价，按型号、显存、实例 GPU 数分别存储 |
| 厂商财报 | 手动录入 Micron / SK hynix / Samsung 的 bit 出货量、ASP 环比与来源 | 季度披露；明确标注手动录入 |

首次真实采集日：2026-09-26。首批 19 个内存相关规格 + 22 个 GPU 配置。品种数量随公开页面变化而变化。

HBM 连续报价、付费历史、实际成交量、GPU 实时库存与厂商 bit 出货量**未自动接入**。厂商出货记录初始为空，不用价格反推或编造出货量。现货价格、模组报价与 GPU 租赁价格不可混为一条指数。

## 界面

- **市场总览**：顶部 DRAM 内存综合指数、独立价格走势图、可切换的报价区间和归档覆盖。指数、主图、详情弹窗的时间范围与单位设置互相独立。
- **价格清单**：类别和关键词筛选、排序、关注列表、规格详情、CSV 导出。
- **供需观察**：透明计算的 DRAM 报价广度、同日同容量 DDR4/DDR5 价格比、厂商财报记录。
- **数据与采集**：公开来源链接、读取状态、采集日志和统计方法。

关注列表保存在当前浏览器。价格、财报记录与采集日志存入本地数据库。

## 内存综合指数

顶部 **SW DRAM / sw-dram-ew-v1** 为本项目自定义的研究指数，不是 DRAMeXchange 官方指数或出货量指数。

固定 4 个 DRAM 非 eTT 规格，各占 25%：

| 成分 | 权重 |
| --- | --- |
| DDR5 16Gb (2Gx8) 4800/5600 | 25% |
| DDR4 16Gb (2Gx8) 3200 | 25% |
| DDR4 8Gb (1Gx8) 3200 | 25% |
| DDR3 4Gb 512Mx8 1600/1866 | 25% |

公式：`指数 = 100 × Σ [0.25 × (本期成分均价 / 基期成分均价)]`。先计算相对价格，再加权，避免美元单价较高的规格自动获得更高权重。

基期为本地首次取得这 4 个成分**同一来源时点**报价的完整观察，设为 100。同时到达的成分先合并再计算；只生成完整、来源时点一致的指数样本。若成分缺失或新旧日期混合，显示上一有效指数并提示等待，不重新分配权重、不回填缺失日期。

基期和成分固定，切换 7D / 30D / 90D 不会重新设为 100。单品种的“起点 100”则归一化到所选窗口的首笔价格，两者是不同口径。NAND、eTT、模组、显存、HBM 与 GPU 不加入此 DRAM 指数。

可展开“成分与计算方法”核对基期价格与权重，或通过网页“指数 CSV”导出完整序列。指数由既有报价推导，不向价格数据库写入模拟报价。指数基准日期是采集日，来源报价日期单独展示。

## 自动采集

服务启动后检查到期任务；每个来源最多每 6 小时自动读取一次。手动采集有 5 分钟冷却。两来源独立处理，一个失败不会阻止另一个入库。线程锁和文件锁避免重复并发采集。

macOS 后台服务（可随时移除，不删除数据）：

```bash
# 登录后启动网页服务和定时采集，关闭网页不影响采集
.venv/bin/python scripts/manage_agent.py install

# 查看状态
.venv/bin/python scripts/manage_agent.py status

# 停止服务并移除登录项，保留数据库
.venv/bin/python scripts/manage_agent.py remove
```

安装前停止同端口的前台 `server.py`，避免冲突。生成的服务配置位于 `scripts/local.silicon-watch.plist`；实际安装到当前用户的 `~/Library/LaunchAgents/`。移动项目后需重新安装服务。`KeepAlive` 会在进程退出后重启，登录时自动加载。

**电脑需要开机、联网并处于唤醒状态。** 关机/休眠期间无法采集，恢复后补做一次到期检查，不能补造错过的历史。要 24/7 连续记录，需把采集器放到持续在线的服务器；此版本未部署到公网。

也可单独运行采集器：

```bash
.venv/bin/python -m tracker.collect
.venv/bin/python -m tracker.collect --force  # 仍保留5分钟冷却
```

Linux 可通过 cron 每小时触发上述命令，采集器内部会控制 6 小时间隔。不要同时安装多个使用不同数据目录的任务，除非有意维护独立历史库。

## 数据准确性

1. **不生成历史。** 首次记录的 `observed_at` 是实际读取时间；来源几天前发布的报价单独保存为 `published_at`，不会回填成过去采集的数据。
2. **去重不补点。** 有来源时间的内存报价按来源时间与内容去重；同一旧报价重复读取不会增加历史点。来源同一时段修订报价会记录修订；较旧缓存不能覆盖较新报价。
3. **GPU 每日观察。** 来源未披露报价时间，按 UTC 日存档当前挂牌价；每天再次读取的相同价格是真实观察，同一天相同值不重复存。当天价格变动会新增记录。
4. **两个涨跌口径。** “来源期变动”原样使用来源的交易时段或周变化；7/30 日变化由本地实测价格计算，使用目标日前最近、且不早于目标日 3 天的基准。缺少基准显示 `—`。所有百分比表示价格变化，不表示需求或出货量变化。
5. **来源较旧。** DRAM/Flash 超过 4 天、周度模组/GDDR/晶圆超过 10 天标记为旧报价；GPU 超过 2 天未读取标记为旧数据。任何品种超过 24 小时未成功读取也会标记。阈值是本产品的提示规则，不是来源更新承诺。
6. **失败不覆盖。** 网络异常、字段缺失、无效价格或页面结构变化会记录错误，保留原数据，不填 0。每个来源一次入库为事务，异常整体回滚。
7. **原始页面可追溯。** gzip 页面以 SHA-256 为文件名保存；CSV 包含对应 `raw_sha256`。不访问登录区，不购买历史或尝试绕过付费限制。

解析器依赖来源当前公开表格结构；来源改版时可能需要更新。当前 Lambda 配置按 tab 的 GPU 数识别，不按表格出现顺序猜测。DRAMeXchange 复用了部分 HTML id，解析器按报价栏目识别。

## 文件与备份

```text
server.py                    本地 HTTP API + 定时线程
tracker/collectors.py         来源解析与口径
tracker/collect.py            网络采集、存档、频率控制
tracker/store.py              SQLite、去重与涨跌计算
static/                      无构建依赖的网页
data/prices.sqlite3          价格、日志、手动财报记录
data/raw/<source>/*.html.gz  原始公开页面
data/service*.log            macOS 后台服务日志
tests/fixtures/              已读取的真实公开报价表测试夹具
```

`data/` 在 `.gitignore` 中，数据库不会随代码推送。CSV 可从网页导出全部或单品种历史。若服务在运行，使用 SQLite backup 避免漏掉 WAL 中的记录：

```bash
.venv/bin/python -c "import sqlite3; s=sqlite3.connect('data/prices.sqlite3'); d=sqlite3.connect('data/backup.sqlite3'); s.backup(d); d.close(); s.close()"
```

完整迁移需备份数据库和 `data/raw/`。支持 `SILICON_DATA_DIR` 自定义数据目录。

## 验证

```bash
.venv/bin/python -m unittest discover -s tests -v
```

浏览器验收使用独立临时数据库，不修改实际价格或研究记录；覆盖桌面/手机、单点历史、归一化、筛选、搜索、关注持久化、CSV、财报增删、转义、接口校验和断网状态：

```bash
.venv/bin/python -m pip install playwright
.venv/bin/python scripts/browser_check.py
```

浏览器脚本使用 macOS 已安装的 Google Chrome；其他系统需调整可执行文件路径。截图输出到 `artifacts/`。

## Render 云端部署

完整步骤见 `RENDER部署说明.txt`。`render.yaml` 配置 Python Web Service、健康检查和持久磁盘（付费）。
`SILICON_PUBLIC=1` 启用公网只读看板，绑定 `0.0.0.0:$PORT`，保留 CSV 导出和后台自动采集；禁止匿名修改财报与手动采集。
`python scripts/render_start.py` 在空数据目录中导入 `seed/` 快照，已有数据库不会被覆盖。
本地运行 `python scripts/package_render.py` 可生成包含当前历史快照的 `dist/silicon-watch-render.zip`。
