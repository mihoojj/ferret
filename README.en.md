<div align="center">
  <img src="./assets/logo.jpg" width="96" height="96" alt="Ferret Logo" style="border-radius: 20px;" />
  <h1>Ferret (雪貂)</h1>
  <p><strong>Ferret out real AI prices &amp; hidden traps.</strong></p>
  <p>100% AGPL-3.0 open-source workbench for AI subscription landed pricing, API relay probing, official regional benchmarks, and quota reset monitoring.</p>

  <p>
    <a href="./LICENSE"><img src="https://img.shields.io/badge/License-AGPL--3.0-10B981?style=flat-square" alt="AGPL-3.0 License" /></a>
    <img src="https://img.shields.io/badge/Next.js-15-09090B?style=flat-square&logo=nextdotjs" alt="Next.js 15" />
    <img src="https://img.shields.io/badge/Node.js-22_SQLite-09090B?style=flat-square&logo=nodedotjs" alt="Node 22 SQLite" />
    <img src="https://img.shields.io/badge/MCP-Zero--Key-10B981?style=flat-square" alt="MCP Zero-Key" />
    <a href="./README.md"><img src="https://img.shields.io/badge/文档-简体中文-27272A?style=flat-square" alt="Chinese README" /></a>
  </p>
</div>

---

## Highlights

- **Real Landed Price & Rule-Based Pitfall Radar**: Automatically factors payment gateway fees into the real landed price (`CNY / USDT` toggle) and flags hidden caveats (`first-login-only warranty`, `password required`, `shared seat`, `abnormal low-price outlier`).
- **30-Day Safe Floor Sparkline & Side-by-Side PK Drawer**: Persists 30-day SKU price history in Node 22 built-in SQLite (`node:sqlite`, zero native compilation) and lets users compare up to 3 offers side-by-side or copy a structured prompt for an AI advisor.
- **Unified API Relay Normalization**: Normalizes relay providers to `CNY per official $1 usage`, alongside zero-key TTFT latency and 24h rolling uptime probes.
- **Official Regional Price Benchmarks**: Converts US / Turkey / Nigeria / Japan / Brazil / Indonesia official subscription tiers using live FX rates.
- **Official Quota Reset Monitor**: Tracks official Codex, Antigravity, Claude, and Grok Bot quota reset announcements with a 90-day interactive calendar and bilingual post cards.
- **Self-Service Merchant Onboarding (`OpenFeed v1`)**: Built-in `POST /api/v1/merchants/validate` endpoint (SSRF-safe + Zod schema + live pitfall preview) plus automated GitHub Actions PR validation.
- **Static Slice Edge Architecture**: Pre-builds tiny static JSON slices (`public/slices/*.json`) for instant SKU switching on Vercel, Cloudflare, or single-container Docker.
- **Agent-Native (`/llms.txt` + Zero-Key MCP)**: Ships with [`ferret-price-mcp`](./packages/mcp/README.md) for Claude Code, Cursor, and Codex.

## Quick Start

```bash
git clone https://github.com/mihoojj/ferret.git
cd ferret
pnpm install
pnpm sync
pnpm dev
```

Or self-host in a single Docker container:

```bash
docker compose up -d --build
```

## Zero-Key MCP Integration

```bash
claude mcp add ferret -- npx -y ferret-price-mcp
```

## License

[AGPL-3.0 License](./LICENSE) (Free for open-source & personal self-hosting; commercial license available for closed-source hosted services.)
