import type { WalletPnl } from '../api/insights';

const MINUS = '−';

export function signedUsd(v: number): string {
  const abs = Math.abs(v).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${v < 0 ? MINUS : '+'}$${abs}`;
}

export type PnlTone = 'gain' | 'loss' | 'flat';

export function toneOfPnl(v: number | null): PnlTone {
  if (v === null || Math.abs(v) < 0.005) return 'flat';
  return v > 0 ? 'gain' : 'loss';
}

function formatPrice(v: number): string {
  if (v >= 1) return v.toLocaleString('en-US', { maximumFractionDigits: 2 });
  return v.toPrecision(3);
}

/** The token page row, or null when there is nothing to show. */
export function tokenPnlRow(
  pnl: WalletPnl | undefined,
  mint: string,
): { value: string; tone: PnlTone; sub: string } | null {
  if (!pnl || !pnl.available) return null;
  const t = pnl.tokens.find((x) => x.mint === mint);
  if (!t || (t.unrealizedUsd === null && t.realizedUsd === null)) return null;
  const unrealized = t.unrealizedUsd ?? 0;
  const parts: string[] = [];
  if (t.realizedUsd !== null && Math.abs(t.realizedUsd) >= 0.005)
    parts.push(`${signedUsd(t.realizedUsd)} on sales`);
  if (t.averageBuyUsd !== null)
    parts.push(`avg buy $${formatPrice(t.averageBuyUsd)}`);
  return {
    value: signedUsd(unrealized),
    tone: toneOfPnl(unrealized),
    sub: parts.length ? parts.join(' · ') : 'on what you hold',
  };
}

/** The balance screen summary, or null. */
export function walletPnlSummary(
  pnl: WalletPnl | undefined,
): { unrealized: string; realized: string; tone: PnlTone } | null {
  if (!pnl || !pnl.available) return null;
  if (
    pnl.tokens.length === 0 &&
    pnl.realizedUsd === 0 &&
    pnl.unrealizedUsd === 0
  )
    return null;
  return {
    unrealized: signedUsd(pnl.unrealizedUsd),
    realized: signedUsd(pnl.realizedUsd),
    tone: toneOfPnl(pnl.unrealizedUsd),
  };
}
