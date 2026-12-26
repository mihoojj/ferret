# ferret-price-mcp

Zero-key Model Context Protocol (MCP) server for **雪貂 · Ferret** — query real landed CNY/USDT AI subscription prices, API relay rates, official low-price regions, and official quota resets directly inside Claude Code, Cursor, or Codex.

## Quick Start

```bash
claude mcp add ferret -- npx -y ferret-price-mcp
```

Optional: point to your self-hosted Ferret instance so MCP queries read your live synced slices:

```bash
FERRET_API_URL=https://your-ferret.example.com npx -y ferret-price-mcp
```

## Available Tools

- `search_ai_prices` — Filter by product/SKU with `excludeFirstLoginOnly` and `excludePasswordRequired`.
- `compare_api_relays` — Sort API relays by real `¥ / official $1` rate, 24h uptime, and TTFT latency.
- `get_quota_resets` — Live official quota resets for Codex, Antigravity, Claude, and Grok Bot.
- `get_official_low_regions` — Official regional pricing benchmarks in CNY.
- `get_sku_detail` — Full quotes & 30-day price history for any SKU.

## License

MIT
