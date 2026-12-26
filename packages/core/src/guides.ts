/**
 * Curated 2026 Official API pricing benchmarks, Coding Plans, SKU quota references,
 * and concise per-brand buying decision tables.
 */

export interface OfficialApiModelBenchmark {
  id: string;
  model: string;
  vendor: string;
  inputUsdPer1m: number;
  outputUsdPer1m: number;
  context: string;
  note: string;
}

export interface CodingPlanBenchmark {
  id: string;
  name: string;
  vendor: string;
  priceLabel: string;
  subtitle: string;
  quotas: string[];
  advice: string;
}

export interface SkuQuotaReference {
  pills: string[];
  note: string;
}

export interface SpecBuyingRow {
  spec: string;
  skuId?: string;
  delivery: string;
  audience: string;
  risk: string;
}

export const OFFICIAL_API_BENCHMARKS: OfficialApiModelBenchmark[] = [
  { id: "gpt-6-2", model: "GPT-6.2 Sol / GPT-5.6", vendor: "OpenAI", inputUsdPer1m: 2.0, outputUsdPer1m: 10.0, context: "1.05M", note: "旗舰推理与 Codex 主力" },
  { id: "gpt-5-4-mini", model: "GPT-5.4 Mini", vendor: "OpenAI", inputUsdPer1m: 0.4, outputUsdPer1m: 1.6, context: "400K", note: "高频轻量代理与补全" },
  { id: "claude-sonnet-5-5", model: "Claude Sonnet 5.5 / 4.6", vendor: "Anthropic", inputUsdPer1m: 2.0, outputUsdPer1m: 10.0, context: "1M", note: "Claude Code 日常开发主力" },
  { id: "claude-opus-5", model: "Claude Opus 4.8 / Fable 5", vendor: "Anthropic", inputUsdPer1m: 10.0, outputUsdPer1m: 50.0, context: "1M", note: "复杂架构重构与长程 Agent" },
  { id: "gemini-4-neon", model: "Gemini 4 Neon / 3 Pro", vendor: "Google", inputUsdPer1m: 3.0, outputUsdPer1m: 15.0, context: "1.05M", note: "超长上下文与多模态理解" },
  { id: "gemini-3-flash", model: "Gemini 3.5 Flash", vendor: "Google", inputUsdPer1m: 0.3, outputUsdPer1m: 1.5, context: "1M", note: "极速低成本检索与总结" },
  { id: "deepseek-v4-1", model: "DeepSeek V4.1 Flash", vendor: "DeepSeek", inputUsdPer1m: 0.15, outputUsdPer1m: 0.6, context: "1M", note: "极致性价比高并发推理" },
  { id: "qwen4-max", model: "Qwen4 Max / 3.8-Max", vendor: "阿里云通义", inputUsdPer1m: 1.5, outputUsdPer1m: 4.5, context: "1M", note: "中文长文本与代码综合均衡" },
];

export const CODING_PLAN_BENCHMARKS: CodingPlanBenchmark[] = [
  {
    id: "plan-gpt",
    name: "ChatGPT Plus / Pro",
    vendor: "OpenAI",
    priceLabel: "$20 ~ $200 / 月",
    subtitle: "网页 + Codex CLI · 额度按 API 原价折算",
    quotas: ["Plus: 5h ~$25 / 周 $120 / 月 $450", "Pro 5x: 5h $150 / 月 $3,200", "Pro 20x: 5h $300 / 月 $8,000"],
    advice: "重度跑 Codex 时买 Pro 5x/20x 折合单价极低；日常请勿无脑开 Fast 模式。",
  },
  {
    id: "plan-claude",
    name: "Claude Pro / Max",
    vendor: "Anthropic",
    priceLabel: "$20 ~ $200 / 月",
    subtitle: "Claude Code 主力 · 5 小时滚动窗口",
    quotas: ["Pro: 5h ~$5 / 周 $30 / 月 $130", "Max 5x: 5h $60 / 月 $1,300", "Max 20x: 5h $150 / 月 $3,200"],
    advice: "Pro 档跑 Claude Code 极易限流；每天 2h+ 编程建议上 Max 5x 或对照中转站按量付。",
  },
  {
    id: "plan-grok",
    name: "Grok · The X Subscription",
    vendor: "xAI",
    priceLabel: "$8 ~ $200 / 月",
    subtitle: "一份订阅三合一：Grok + Cursor + X Premium",
    quotas: ["Plus $8 (1x)", "Premium $30 (4x + 视频/云Agent)", "Super $100 (15x) · Ultra $200 (50x)"],
    advice: "同时用 Grok 和 Cursor Agent 时性价比极高，配额每周自动刷新。",
  },
  {
    id: "plan-cn",
    name: "国产 Coding Plan",
    vendor: "阿里云百炼 / MiniMax / 腾讯云",
    priceLabel: "¥39 ~ $10 / 月",
    subtitle: "兼容 Anthropic & OpenAI 协议 · 国内直连",
    quotas: ["MiniMax $10: 1,500 req / 5h", "百炼 Lite ¥39: 700 Credits / 5h"],
    advice: "零网络门槛、价格极低，非常适合做高频补全与常规脚本开发主力。",
  },
];

export const SKU_QUOTA_REFERENCES: Record<string, SkuQuotaReference> = {
  "chatgpt-plus": { pills: ["5h 限额 ~$25", "周限额 ~$120", "月限额 ~$450"], note: "适合日常网页 + 轻度 Codex；高频编程建议看 Pro 100" },
  "chatgpt-plus-account": { pills: ["5h 限额 ~$25", "周限额 ~$120", "月限额 ~$450"], note: "权益与直充相同，但账号归属商家，认准双质保 30 天" },
  "chatgpt-pro-100": { pills: ["5h 限额 ~$150", "周限额 ~$800", "月限额 ~$3,200"], note: "单人重度 Codex 开发性价比最高档位" },
  "chatgpt-pro": { pills: ["5h 限额 ~$300", "周限额 ~$2,000", "月限额 ~$8,000"], note: "20X 顶配推理与高并发 Agent 专用" },
  "claude-pro": { pills: ["5h 限额 ~$5", "周限额 ~$30", "月限额 ~$130"], note: "适合网页对话，跑 Claude Code 易限流，尽量少开 Opus" },
  "claude-max-5x": { pills: ["5h 限额 ~$60", "周限额 ~$400", "月限额 ~$1,300"], note: "每天 1~2 小时 Claude Code 主力编码推荐档" },
  "claude-max-20x": { pills: ["5h 限额 ~$150", "周限额 ~$800", "月限额 ~$3,200"], note: "每天 4~5 小时重度 Claude Code 全天候开发" },
  "supergrok": { pills: ["Plus 的 4x 用量", "含 Cursor 云端 Agent", "含视频与 X Premium"], note: "一份订阅同时覆盖 Grok + Cursor + X" },
  "grok-plus": { pills: ["1x 基准用量", "含 Cursor 基础 Agent", "含 X Premium"], note: "入门性价比极高的三合一订阅" },
};

export const BRAND_BUYING_GUIDES: Record<string, { title: string; subtitle: string; rows: SpecBuyingRow[] }> = {
  gpt: {
    title: "GPT / Codex 规格怎么选",
    subtitle: "直充开通在自己账号最稳妥；成品号、半价与 Team 席位门槛更低，下单前看清账号归属与质保天数。",
    rows: [
      { spec: "Plus 月付直充", skuId: "chatgpt-plus", delivery: "充进自己账号，保留全部聊天记录", audience: "长期自用主力号", risk: "优先选免交密码 CDK / 菲区官充，避开「限老号续费」" },
      { spec: "Plus 独享成品号", skuId: "chatgpt-plus-account", delivery: "商家开好的独立账号，含邮箱 2FA", audience: "不绑主号、高性价比体验", risk: "邮箱归商家，认准「双质保 30 天」且勿私改密码" },
      { spec: "Plus 半价直充", skuId: "chatgpt-plus-half", delivery: "利用官方 50% 挽留/首月优惠直充", audience: "账号满足官方半价资格", risk: "资格不符会充值失败，次月恢复正价续费" },
      { spec: "Pro 100 / 200", skuId: "chatgpt-pro-100", delivery: "5X / 20X 算力与高额 Codex 配额", audience: "重度 Codex 编程与深度研究", risk: "认准 100 vs 200 美元档位，优先菲/智官方直充" },
      { spec: "Team 席位", skuId: "chatgpt-team", delivery: "受邀加入商家 Business 工作区", audience: "Plus 额度不够、暂不升 Pro", risk: "管理员可移出成员；轮换车到点换人，勿存敏感数据" },
    ],
  },
  claude: {
    title: "Claude 规格与防封怎么选",
    subtitle: "Claude 网页绑虚拟卡风控极严，优先选 iOS 礼品卡渠道直充或已过 KYC 的稳定账号。",
    rows: [
      { spec: "Claude Pro 直充", skuId: "claude-pro", delivery: "iOS 渠道给本人号直充 1 个月", audience: "已有稳定老号的用户", risk: "务必使用干净住宅 IP，避免频繁切节点触发封号" },
      { spec: "Claude Pro 成品号", skuId: "claude-pro-account", delivery: "商家注册好的独享成品号（区分免K/过K）", audience: "自己注册受阻的新手", risk: "看清是否写「封号不保」，优先选双质保" },
      { spec: "Claude Max 5X / 20X", skuId: "claude-max-5x", delivery: "Claude Code 高配编程额度", audience: "重度终端编码开发者", risk: "大额订阅优先日/美 iOS 渠道，或先看中转站按量付" },
      { spec: "Claude KYC 代过", skuId: "claude-kyc", delivery: "自助提交 Persona / Portal 验证链接", audience: "账号触发实名弹窗被锁", risk: "认准「免交密码 · 不过全退」商家" },
    ],
  },
  gemini: {
    title: "Gemini / 反重力怎么选",
    subtitle: "Google AI Pro 支持 5 人家庭组分摊，是当前全网人均成本最低的旗舰订阅之一。",
    rows: [
      { spec: "Gemini Pro 家庭组", skuId: "gemini-ai-pro-family", delivery: "邀请自己谷歌号加入 5 席家庭组", audience: "追求极致性价比的日常用户", risk: "核对是否包含 Antigravity（部分拼车标明不包反重力）" },
      { spec: "Gemini Pro 直充", skuId: "gemini-ai-pro", delivery: "本人号独享 2TB + Gemini Pro", audience: "需要完整个人权益与稳定存储", risk: "有海外卡可直接对照玻利维亚官方区（约 ¥80）" },
      { spec: "Antigravity / Ultra", skuId: "gemini-ai-ultra", delivery: "最高反重力配额 + 30TB + Veo3", audience: "高频 Agent 编码与视频创作者", risk: "Ultra 5X/20X 差价大，确认需求档位再下单" },
    ],
  },
  grok: {
    title: "Grok / X 三合一怎么选",
    subtitle: "2026 年起 Grok 订阅已整合 Cursor Agent 与 X Premium，四档按用量倍数递增。",
    rows: [
      { spec: "Grok Plus ($8)", skuId: "grok-plus", delivery: "1x 基准用量 + 基础 Cursor + X", audience: "轻度对话与 X 蓝标需求", risk: "不含视频生成与云端 Cursor Agent" },
      { spec: "Grok Premium ($30)", skuId: "supergrok", delivery: "4x 用量 + 视频 + Cursor 云端 Agent", audience: "主力日常使用", risk: "官方半价活动期卡网直充比美区省 30%+" },
      { spec: "Grok Super / Ultra", skuId: "grok-super-100", delivery: "15x / 50x 顶配多代理并发", audience: "极重度推理与开发者", risk: "美区即底价，大额下单务必选满月质保老店" },
    ],
  },
};

/**
 * Maps a SKU id to its matching `OFFICIAL_REGIONS` productName so QuoteTable
 * can embed inline official regional price comparisons directly under the 30d chart.
 */
export const SKU_TO_OFFICIAL_PRODUCT: Record<string, string> = {
  "chatgpt-go": "ChatGPT Go",
  "chatgpt-plus": "ChatGPT Plus",
  "chatgpt-plus-account": "ChatGPT Plus",
  "chatgpt-plus-half": "ChatGPT Plus",
  "chatgpt-pro-100": "ChatGPT Pro 100刀档",
  "chatgpt-pro": "ChatGPT Pro 200刀档",
  "chatgpt-pro-500": "ChatGPT Pro 500刀档",
  "claude-pro": "Claude Pro",
  "claude-pro-account": "Claude Pro",
  "claude-max-5x": "Claude Max 5x",
  "claude-max-20x": "Claude Max 20x",
  "google-ai-plus": "Google AI Plus",
  "gemini-ai-pro": "Google AI Pro",
  "gemini-ai-pro-account": "Google AI Pro",
  "gemini-ai-pro-family": "Google AI Pro",
  "antigravity-pro": "Google AI Pro",
  "gemini-ai-ultra-5x": "Google AI Ultra 5x",
  "gemini-ai-ultra": "Google AI Ultra 20x",
  "grok-plus": "Grok Plus",
  "supergrok": "Grok Premium",
  "grok-super-100": "Grok Super",
  "supergrok-heavy": "Grok Ultra",
  "cursor-pro": "Cursor Pro",
  "copilot-pro": "GitHub Copilot Pro",
  "perplexity-pro": "Perplexity Pro",
  "midjourney-pro": "Midjourney Standard",
};
