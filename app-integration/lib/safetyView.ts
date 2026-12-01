import type { TokenSafety } from '../api/insights';

export type SafetyTone = 'good' | 'neutral' | 'warn' | 'bad';

export interface SafetyView {
  label: string;
  tone: SafetyTone;
  /** One line for the swap screen. */
  summary: string;
  /** Lines for the token page, most serious first. */
  details: string[];
}

const FLAG_TEXT: Record<string, string> = {
  freeze_authority: 'The issuer can freeze your balance',
  honeypot: 'Flagged as a honeypot: you may not be able to sell',
  mint_authority: 'The issuer can still mint more tokens',
  low_score: 'Low trust score',
  few_holders: 'Very few holders',
  concentrated: 'A few wallets hold most of the supply',
  dev_holding: 'The creator holds a large share',
  low_liquidity: 'Low liquidity: it may be hard to sell',
  new_pool: 'Started trading less than 2 days ago',
  heavy_selling: 'Heavy selling in the last 24 hours',
  not_indexed: 'No market data yet',
};

function compactUsd(v: number): string {
  if (v >= 1e6) return `$${(v / 1e6).toFixed(1)}M`;
  if (v >= 1e3) return `$${Math.round(v / 1e3)}K`;
  return `$${Math.round(v)}`;
}

/** "3 days", "5 months", "2 years". */
export function ageLabel(fromIso: string, now: number): string {
  const days = Math.max(
    0,
    Math.floor((now - Date.parse(fromIso)) / 86_400_000),
  );
  if (days < 1) return 'less than a day';
  if (days < 60) return `${days} day${days === 1 ? '' : 's'}`;
  const months = Math.floor(days / 30);
  if (months < 24) return `${months} months`;
  return `${Math.floor(days / 365)} years`;
}

function pct(v: number): string {
  return `${v.toLocaleString('en-US', { maximumFractionDigits: 1 })}%`;
}

export function safetyView(
  s: TokenSafety,
  now: number = Date.now(),
): SafetyView {
  const reasons = s.flags
    .map((f) => FLAG_TEXT[f])
    .filter((x): x is string => !!x);
  const facts: string[] = [];
  if (s.score !== null) facts.push(`Trust score ${s.score}/100`);
  if (s.holders !== null)
    facts.push(`${s.holders.toLocaleString('en-US')} holders`);
  if (s.top10Percent !== null)
    facts.push(`Top 10 wallets hold ${pct(s.top10Percent)}`);
  if (s.liquidityUsd !== null)
    facts.push(`${compactUsd(s.liquidityUsd)} of liquidity`);
  if (s.firstPoolAt !== null)
    facts.push(`Trading for ${ageLabel(s.firstPoolAt, now)}`);
  if (s.buys24h !== null && s.sells24h !== null)
    facts.push(`${s.buys24h} buys and ${s.sells24h} sells in 24h`);
  switch (s.level) {
    case 'trusted':
      return {
        label: 'Listed by Stealf',
        tone: 'good',
        summary: 'Listed by Stealf.',
        details: [],
      };
    case 'ok':
      return {
        label: 'Low risk',
        tone: 'good',
        summary: 'No red flags found.',
        details: [...facts, 'No mint or freeze authority'],
      };
    case 'caution':
      return {
        label: 'Use caution',
        tone: 'warn',
        summary: `${reasons[0] ?? 'Some risk signals'}. Check the token before you swap.`,
        details: [...reasons, ...facts],
      };
    case 'danger':
      return {
        label: 'High risk',
        tone: 'bad',
        summary: `${reasons[0] ?? 'Serious risk signals'}. Swapping into it is risky.`,
        details: [...reasons, ...facts],
      };
    default:
      return {
        label: 'Unknown',
        tone: 'neutral',
        summary:
          'No data on this token yet. Check the mint address before you swap.',
        details: ['No data on this token yet'],
      };
  }
}
