/**
 * Client-safe outbound link helper that routes merchant & relay clicks through `/go`
 * for real click attribution (Upstash Redis) and private server-side AFF injection
 * without embedding affiliate parameters in open-source registry files.
 */

export type OutboundKind = "quote" | "relay" | "partner";

export function buildOutboundUrl(params: {
  type: OutboundKind;
  id: string;
  url?: string;
  skuId?: string;
}): string {
  const qs = new URLSearchParams();
  qs.set("type", params.type);
  qs.set("id", params.id);
  if (params.skuId) qs.set("sku", params.skuId);
  if (params.url) qs.set("u", params.url);
  return `/go?${qs.toString()}`;
}
