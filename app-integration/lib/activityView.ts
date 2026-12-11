/** Plain-language rows for the token page's top holders and latest trades. */

/** "9bMp…ABfX" */
export function shortAddress(address: string): string {
  return address.length > 10
    ? `${address.slice(0, 4)}…${address.slice(-4)}`
    : address;
}

/** "1.2M", "45.3K", "820", "0.0123": a compact token amount for a dense feed. */
export function compactAmount(amount: number): string {
  const abs = Math.abs(amount);
  if (!Number.isFinite(abs)) return '0';
  if (abs >= 1e9) return `${(abs / 1e9).toFixed(1)}B`;
  if (abs >= 1e6) return `${(abs / 1e6).toFixed(1)}M`;
  if (abs >= 1e4) return `${(abs / 1e3).toFixed(1)}K`;
  if (abs >= 1)
    return abs.toLocaleString('en-US', { maximumFractionDigits: 2 });
  return abs.toPrecision(3);
}

/** "$151", "$1.2K", "<$1". */
export function compactUsd(usd: number): string {
  if (!Number.isFinite(usd) || usd < 1) return '<$1';
  if (usd >= 1e6) return `$${(usd / 1e6).toFixed(1)}M`;
  if (usd >= 1e4) return `$${(usd / 1e3).toFixed(1)}K`;
  return `$${Math.round(usd).toLocaleString('en-US')}`;
}

/** "now", "45s", "12m", "3h", "2d". */
export function timeAgo(iso: string, now: number): string {
  const s = Math.max(0, Math.floor((now - Date.parse(iso)) / 1000));
  if (!Number.isFinite(s)) return '';
  if (s < 10) return 'now';
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
}

/** "20%" or "4.9%": one decimal under 10%. */
export function holderShare(percentage: number): string {
  return percentage >= 10
    ? `${Math.round(percentage)}%`
    : `${percentage.toFixed(1)}%`;
}

/** How much of the supply the listed holders own together, as one plain sentence. */
export function holdersSummary(percentages: readonly number[]): string | null {
  if (percentages.length === 0) return null;
  const total = percentages.reduce((a, b) => a + b, 0);
  return `The top ${percentages.length} wallets hold ${holderShare(total)} of the supply.`;
}

/** "3 buys, 2 sells in the latest trades" with the buy share of the volume. */
export function tradesSummary(
  trades: readonly { kind: 'buy' | 'sell'; volumeUsd: number }[],
): string | null {
  if (trades.length === 0) return null;
  const buys = trades.filter((t) => t.kind === 'buy');
  const buyUsd = buys.reduce((a, t) => a + t.volumeUsd, 0);
  const total = trades.reduce((a, t) => a + t.volumeUsd, 0);
  const share = total > 0 ? Math.round((buyUsd / total) * 100) : 0;
  return `${share}% of the recent volume is buying.`;
}
