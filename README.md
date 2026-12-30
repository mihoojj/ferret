<div align="center">
  <img src="./assets/logo.jpg" width="96" height="96" alt="Ferret Logo" style="border-radius: 20px;" />
  <h1>雪貂 · Ferret</h1>
  <p><strong>Ferret out real AI prices &amp; hidden traps.</strong></p>
  <p>100% AGPL-3.0 开源的 AI 订阅发卡比价、API 中转实测、官方低价区汇率对照与额度重置监控工作台</p>

  <p>
    <a href="./LICENSE"><img src="https://img.shields.io/badge/License-AGPL--3.0-10B981?style=flat-square" alt="AGPL-3.0 License" /></a>
    <img src="https://img.shields.io/badge/Next.js-15-09090B?style=flat-square&logo=nextdotjs" alt="Next.js 15" />
    <img src="https://img.shields.io/badge/Node.js-22_SQLite-09090B?style=flat-square&logo=nodedotjs" alt="Node 22 SQLite" />
    <img src="https://img.shields.io/badge/MCP-Zero--Key-10B981?style=flat-square" alt="MCP Zero-Key" />
    <a href="./README.en.md"><img src="https://img.shields.io/badge/Docs-English-27272A?style=flat-square" alt="English README" /></a>
  </p>
</div>

---

## 为什么做雪貂 · Ferret？

买 ChatGPT Plus / Pro、Claude Pro / Max、Gemini / Antigravity、Cursor 或 API 中转站时，普通用户和开发者经常踩这几个坑：

1. **标价与到手价不一致**：标 ¥90，结算时支付宝/微信再加 3%~5% 通道手续费；
2. **标题暗藏文字陷阱**：把「仅保首登」「需交邮箱密码」「多人共享车」混在正常商品里一起按低价排序；
3. **API 中转倍率不透明**：有的按 1 元 = 1 刀、有的按官方汇率打折，延迟和 24h 稳定性完全看不到；
4. **错过官方额度重置**：OpenAI Codex、Claude、Antigravity、Grok 官方偶尔会发额度重置或补偿重置卡，全靠翻 X 时间线太累。

**Ferret（雪貂）** 把这些全部做成一个**零外部数据库依赖、静态切片毫秒级加载、支持 AI Agent 免 Key 接入（MCP + `/llms.txt`）**的 AGPL-3.0 开源工作台。

---

## 页面预览

| 订阅比价工作台 & 30 天稳妥底价走势 | 官方额度重置日历 & 真实头像双语原帖 |
| :---: | :---: |
| ![Ferret Workbench](./docs/screenshots/workbench-dark.png) | ![Ferret Reset Monitor](./docs/screenshots/reset-monitor-dark.png) |

---

## 核心特性

- **真实到手价 & 规则透明的 AI 避坑标签**：自动计入支付手续费（`标价 × (1 + 费率)`），支持 `CNY / USDT` 一键切换，自动提取 `满月全保`、`免交密码`、`可原号续费`、`仅保首登`、`需交密码`、`异常低价预警`（低于中位价 28% 自动标红）。
- **30 天稳妥底价走势 & 横向 PK 抽屉**：每个 SKU 持久化记录 30 天价格轨迹（SQLite），支持勾选最多 3 家加入右侧抽屉横向对比，并一键「**复制给 AI 导购**」。
- **API 中转站统一口径**：全部折算为 `¥ / 官方 $1 用量`，附带无 Key `/api/status` 探活延迟（TTFT）与 24h 滚动在线率。
- **官方低价区实时汇率对照**：自动拉取实时汇率换算美区 / 土区 / 尼区 / 日区 / 巴西区 / 印尼区官方价与锁卡风控提示。
- **官方额度重置监控**：实时同步 Codex / Antigravity / Claude / Grok Bot 官方 X 账号额度重置与重置卡发放记录，内置 90 天日历热图与 1:1 中英对照原帖卡片。
- **商家自助在线校验（OpenFeed v1）**：内置 `/api/v1/merchants/validate`（含 SSRF 校验 + Zod 协议校验 + 到手价/避坑标签实时预览），支持一键生成预填 GitHub 收录 Issue 或提交 PR 自动过 CI。
- **边缘极速架构**：沿用「预构建静态 JSON 切片 + SSR 直出」架构，单容器零依赖部署，支持 Cloudflare / Vercel 边缘缓存。
- **Agent 原生支持**：自带 `/llms.txt` 与免 Key 的 [`ferret-price-mcp`](./packages/mcp/README.md)，Claude Code / Cursor / Codex 一行接入。

---

## 系统架构

```mermaid
flowchart LR
  subgraph Sources["数据源层 (packages/adapters)"]
    OF["OpenFeed JSON 商家"]
    DJ["独角数卡公开 API"]
    RL["New-API / One-API 探活"]
    FX["实时汇率 API"]
    RS["官方重置追踪 API"]
  end

  subgraph Engine["同步与持久化 (Node 22 Built-in SQLite)"]
    SYNC["pnpm sync\nZod 校验 + 到手价 + 避坑分类"]
    DB[("data/ferret.db\nquotes / relays / price_history")]
    SLICE["静态 JSON 切片\napps/web/public/slices/*.json"]
  end

  subgraph Consumers["消费端"]
    WEB["Next.js 15 工作台\nSSR + Edge Cache"]
    API["REST API & /llms.txt\n/api/v1/slices/* · /merchants/validate"]
    MCP["ferret-price-mcp\nClaude Code / Cursor / Codex"]
  end

  OF --> SYNC
  DJ --> SYNC
  RL --> SYNC
  FX --> SYNC
  SYNC --> DB
  DB --> SLICE
  SLICE --> WEB
  SLICE --> API
  SLICE --> MCP
  RS --> WEB
  RS --> MCP
```

---

## 快速启动

### 方式 1：本地开发（Node.js >= 22，零原生编译依赖）

```bash
git clone https://github.com/mihoojj/ferret.git
cd ferret
pnpm install
pnpm sync          # 拉取实时汇率、校验注册表、落库 SQLite 并生成静态 JSON 切片
pnpm dev           # 启动开发服务器 http://localhost:3000
```

### 方式 2：Docker 单容器一键自托管

```bash
docker compose up -d --build
```

默认监听 `http://localhost:3000`，已内置预构建切片与生产优化配置。

### 方式 3：GitHub Actions 免费定时巡检

仓库内置 [`.github/workflows/sync-prices.yml`](./.github/workflows/sync-prices.yml)，Fork 后在仓库设置中开启 Actions 写权限，即可每 6 小时自动刷新汇率、同步 `registry/merchants.json` 商家报价与中转探活并自动更新静态切片，配合 Vercel 免费托管即享全球边缘加速。

---

## 免 Key 接入 AI Agent（MCP）

在 Claude Code / Cursor / Codex 中执行一行命令，直接让 AI 帮你查全网最稳最低价：

```bash
claude mcp add ferret -- npx -y ferret-price-mcp
```

接入后可直接提问：
- 「今天买 ChatGPT Plus 和 Claude Pro，排除仅保首登和需交密码，哪家真实到手价最划算？」
- 「对比支持 Claude Sonnet 4 的 API 中转站，按每官方 $1 用量折算人民币排序」
- 「最近 90 天 OpenAI Codex 官方有没有发放过额度重置？」

---

## 仓库目录

```text
ferret/
├── apps/web/                 # Next.js 15 + Tailwind v4 前端工作台与 API 路由
├── packages/core/            # 领域类型、到手价与避坑分类引擎、Drizzle Schema、基础目录
├── packages/adapters/        # OpenFeed / 独角数卡 / 中转探活 / 实时汇率适配器 + Node 22 SQLite
├── packages/mcp/             # 免 Key MCP Server (ferret-price-mcp)
├── registry/                 # 社区 PR 商家与中转注册表（CI 自动校验）
├── .github/                  # Issue 模板、CI 与定时同步 Workflow
└── DESIGN.md                 # Neutral Observatory v3.0 视觉规范文档
```

---

## 商家接入与贡献

欢迎提交商家 OpenFeed JSON、补充低价区或完善避坑规则！详见 [CONTRIBUTING.md](./CONTRIBUTING.md)。

## 开源协议

本项目 100% 原创代码，基于 [AGPL-3.0 License](./LICENSE) 开源（个人学习与开源自托管完全免费；如需闭源商业托管，请通过 GitHub 联系获取商业授权）。
