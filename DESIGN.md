# 雪貂 · Ferret 设计系统规范 · Neutral Observatory v3.0（最终定稿）

> **状态：UI 已验收通过并落地生产代码（Next.js 15 + Tailwind v4）**
> **开源协议**：MIT License · 100% 原创实现
> **设计语言**：纯中性深黑（Zinc `#09090B` / `#111113`）× Vercel/Linear 白底黑字主按钮 × 呼应雪貂 A2 Logo 的克制祖母绿（`#10B981`）× Ant Design 5 / Geist `14px` 中文高密度数据表标准

---

## 1. 官方品牌标识（已定稿）

- **正式 Logo**：[logo.jpg](file:///C:/work/ferret/apps/web/public/logo.jpg)（归档原图 [ferret-ip-a2.jpg](file:///C:/work/ferret/assets/ip-logo/ferret-ip-a2.jpg)，基于 `s1dashu/ip-as-logo-skill` `Style 1 · Mascot` 生成，`1024×1024` 暖灰白主体 / 深松林绿眼罩 / 柔雾鼠尾草绿底）。
- **呈现规范**：顶栏 `28×28` `rounded-[7px]`，页脚 `22×22` `rounded-[5px]`，作为独立品牌徽章自然呼应站内祖母绿点缀色。

---

## 2. 色彩系统（严格去紫 · 纯中性 Zinc + 克制祖母绿）

> **硬性红线**：全站彻底禁用 `purple` / `violet` / `indigo` 以及偏蓝紫的 `slate` 色系；所有中性面与文字严格遵守纯中性 `Zinc` 色阶。

| 语义角色 | Dark（默认） | Light（切换） | 严格用途 |
| :--- | :--- | :--- | :--- |
| 页面主背景 `--bg-canvas` | `#09090B` (`zinc-950`) | `#FAFAFA` | 全站主画布 |
| 深层底槽 `--bg-canvas-deep` | `#060608` | `#F4F4F5` | 跑马灯条、页脚深底 |
| 卡片与侧栏 `--bg-surface-1` | `#111113` (`zinc-900`) | `#FFFFFF` | 左侧 SKU 栏、KPI 摘要卡、报价表、重置监控卡 |
| 次级表面 `--bg-surface-2` | `#18181B` | `#F4F4F5` | 搜索框、分段底槽、表头筛选条、X 原帖内卡 |
| 极细边框 `--border-subtle` | `rgba(255,255,255,0.08)` | `rgba(9,9,11,0.085)` | 全站统一中性细线边框 |
| 主 / 次 / 弱文字 | `#F4F4F5` / `#A1A1AA` / `#71717A` | `#09090B` / `#52525B` / `#71717A` | 靠灰度阶梯分主次，绝不给库存/常规文字乱染色 |
| 主 CTA 按钮 `--cta-bg / --cta-ink` | `#F4F4F5` 底 / `#09090B` 字（Hover `#FFF`） | `#18181B` 底 / `#FFF` 字 | 申请收录、商家免费收录、PK 抽屉按钮、CNY/USDT 选中态 |
| 品牌点缀 `--brand-primary` | `#10B981` (`emerald-500`) / `#34D399` | `#059669` | 顶栏下划线、左侧选中 `2px` 指示条、Top 1 指示条与最低价、在线状态点 |
| 正向标签（满月全保/免交密码） | `emerald-500/10` + `#34D399` + `emerald-500/20` | `emerald-600/9` + `#047857` | 质保与免密等正向保障 |
| 警示标签（仅保首登/需交密码） | `amber-500/10` + `#FBBF24` + `amber-500/20` | `amber-600/9` + `#B45309` | 风险与交付提醒 |
| 高危标签（异常低价预警） | `rose-500/10` + `#FB7185` + `rose-500/22` | `rose-600/9` + `#BE123C` | 低于中位价 28% 异常预警 |
| 普通属性（独享/带账单凭证） | `zinc-800/80` + `#D4D4D8`（无描边） | `#F4F4F5` + `#3F3F46` | 常规中性属性 |
| 库存文字 | `#D4D4D8` / 少货 `#A1A1AA` + 仅 `6px` 圆点 | `#27272A` / `#71717A` | 文字永远中性，仅用前导圆点区分状态 |

---

## 3. 开源标准字体阶梯（Ant Design 5 × Vercel Geist `14px` 基础体系）

- **无衬线正文字体**：`"Inter", "PingFang SC", "HarmonyOS Sans SC", "Noto Sans SC", "Microsoft YaHei", system-ui, sans-serif`
- **等宽数字字体**：`"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`（所有价格、倍率、销量、延迟、时间强制 `tabular-nums`）
- **核心字号与字重（中文克制用 `400/500`，避免微软雅黑粗体发肥）**：
  - 首屏 H1：`clamp(1.5rem, 2.2vw, 1.875rem)` / `600`，副标题 `14px`
  - 顶栏品牌 `15px`，频道栏 / 跑马灯 / 搜索框 `13px`，左侧 SKU 项 `13.5px`
  - SKU 摘要卡标题 `17px`，最低价 `21px`，中位/最高/库存 `16px`
  - 报价表店铺名 `14px`（`font-medium 500`），商品原标题 `14px`（`font-normal 400`），标签 `12px`（高 `22px`），销量/时间/表头/标价明细严格守住 `12px` 底线，到手价 `16px`，行内边距 `py-3.5 px-5`

---

## 4. 页面架构与性能铁律

1. **双层吸顶顶栏（`58px` + `44px`）**：`GPT / Codex | Claude | Gemini / 反重力 | Cursor & 编程 | Grok | API 中转站 | 官方低价区 | 重置监控`；
2. **紧凑中性雷达首屏 + `48px` 单行无框滚动跑马灯**（仅展示真实 AI 商品，`@lobehub/icons-static-svg` 原版图标，悬停即停，点击直达对应 SKU）；
3. **全宽 `1560px` 工作台**：左 `232px` 按当前品牌分组 SKU 栏 + 右 5 列价格摘要卡 + 重置动态细条 + 商业赞助隔离条 + 报价表 + 右侧 PK 对比抽屉；
4. **重置监控**：顶部双栏（左最近重置摘要 + 右真实 X 头像原帖卡）→ 中间 4 联一体统计条 → 下方左侧交互月历 + 右侧当日详情与中英 1:1 镜像原帖卡（直接解析上游 `fullText / fullOriginalText / context[]`，无原帖回执事件显示「账户回执核实」卡）；
5. **边缘极速与 Agent 原生**：首页静态预渲染（ISR 5 分钟）+ `/api/v1/slices/*.json` 静态切片 + `/llms.txt` + 免 Key `ferret-price-mcp` + 单容器 Docker。
