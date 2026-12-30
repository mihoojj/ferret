/**
 * SSRF-safe public URL validation for merchant feeds and relay probe URLs.
 */
const PRIVATE_IPV4_PATTERNS = [
  /^127\./,
  /^10\./,
  /^192\.168\./,
  /^169\.254\./,
  /^0\./,
  /^172\.(1[6-9]|2\d|3[0-1])\./,
  /^100\.(6[4-9]|[7-9]\d|1[0-1]\d|12[0-7])\./,
];

const BLOCKED_HOSTS = new Set([
  "localhost",
  "localhost.localdomain",
  "ip6-localhost",
  "metadata.google.internal",
  "metadata",
]);

export function assertSafePublicUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error("URL 格式不合法，请提供完整的 https:// 链接");
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error("仅允许 http:// 或 https:// 协议");
  }

  if (parsed.username || parsed.password) {
    throw new Error("URL 不允许包含用户名或密码");
  }

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!host || BLOCKED_HOSTS.has(host) || host.endsWith(".local") || host.endsWith(".internal")) {
    throw new Error("禁止访问本机或内网域名");
  }

  if (PRIVATE_IPV4_PATTERNS.some((re) => re.test(host))) {
    throw new Error("禁止访问私有网段 IP 地址");
  }

  if (
    host === "::1" ||
    host === "::" ||
    host.startsWith("::ffff:") ||
    host.startsWith("fc") ||
    host.startsWith("fd") ||
    /^fe[89ab][0-9a-f]:/.test(host)
  ) {
    throw new Error("禁止访问本机、IPv4 映射或链路本地 IPv6 地址");
  }

  return parsed;
}

/**
 * Cleanly appends an operator-configured affiliate query string (e.g. "aff=ferret" or "ref=123")
 * to an outbound merchant or relay URL without clobbering existing query parameters.
 */
export function appendAffParam(rawUrl: string, affParam?: string): string {
  const trimmed = (affParam || "").trim().replace(/^\?+/, "");
  if (!trimmed) return rawUrl;
  try {
    const parsed = new URL(rawUrl);
    const extra = new URLSearchParams(trimmed);
    for (const [k, v] of extra.entries()) {
      if (!parsed.searchParams.has(k)) {
        parsed.searchParams.set(k, v);
      }
    }
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}
