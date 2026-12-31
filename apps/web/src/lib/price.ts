/** One decimal from ¥1 up, two below, so cheap accounts never read as ¥0.0. */
export function formatCny(value: number): string {
  if (value > 0 && value < 0.01) return "<¥0.01";
  return `¥${value.toFixed(value >= 1 ? 1 : 2)}`;
}
