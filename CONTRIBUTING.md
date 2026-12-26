# 贡献指南 (Contributing to Ferret)

欢迎为 **雪貂 · Ferret** 提交代码、新增商家源、补充官方低价区数据或改进避坑规则！

## 1. 商家自助接入（推荐 PR 方式）

无需修改任何业务代码，只需两步：

1. 在你的站点发布符合 [OpenFeed v1 规范](./registry/examples/openfeed-sample.json) 的公开 JSON（或在页面「申请收录」弹窗中在线校验通过）。
2. 在 [`registry/merchants.json`](./registry/merchants.json) 中追加你的店铺条目，并将 `"enabled": true`。
3. 本地运行校验：

```bash
pnpm registry:validate
pnpm sync
```

4. 提交 Pull Request —— GitHub Actions 会自动验证 JSON Schema 与链接安全性。

## 2. 新增 API 中转站探活

在 [`registry/relays.json`](./registry/relays.json) 中添加公开 `/api/status` 或 `/v1/models` 探活地址（**严禁提交任何 API Key**），设置 `"enabled": true` 并运行 `pnpm registry:validate`。

## 3. 新增自定义采集适配器

所有适配器位于 `packages/adapters/src/adapters/`，须遵守以下合规原则：

- 仅解析公开授权接口或标准 OpenFeed JSON；
- 使用透明 `User-Agent`，严格设置请求超时；
- 绝不绕过任何 CAPTCHA、Cloudflare 质询或登录访问控制；
- 所有代码须 100% 原创并兼容 **MIT License**。

## 4. 本地开发与验证

```bash
pnpm install
pnpm sync
pnpm typecheck
pnpm build
pnpm dev
```
