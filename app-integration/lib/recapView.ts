/** Plain-language text for the weekly recap and the market cards. */

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

/** "Nov 30 – Dec 6": the end is exclusive, so the label stops the day before. */
export function weekLabel(startIso: string, endIso: string): string {
  const s = new Date(startIso);
  const e = new Date(Date.parse(endIso) - 86_400_000);
  const day = (d: Date) => `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
  return `${day(s)} – ${day(e)}`;
}

/** "$1,240.55" / "-$3.10" / "+$3.10" with `signed`. */
export function usd(value: number, signed = false): string {
  const abs = Math.abs(value).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (!signed) return `${value < 0 ? '-' : ''}$${abs}`;
  if (Math.abs(value) < 0.005) return '$0.00';
  return `${value < 0 ? '-' : '+'}$${abs}`;
}

/** "+12.4%" / "-3.0%". */
export function percent(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '';
  return `${value >= 0 ? '+' : ''}${value.toFixed(1)}%`;
}

export type Tone = 'gain' | 'loss' | 'flat';
export function toneOf(value: number | null): Tone {
  if (value === null || Math.abs(value) < 0.005) return 'flat';
  return value > 0 ? 'gain' : 'loss';
}

/** The one sentence at the top of the recap. */
export function recapHeadline(weekChangeUsd: number | null): string {
  if (weekChangeUsd === null)
    return 'Here is what happened in your wallet last week.';
  if (Math.abs(weekChangeUsd) < 0.01)
    return 'Your wallet held steady last week.';
  return weekChangeUsd > 0
    ? `Your wallet grew by ${usd(weekChangeUsd)} last week.`
    : `Your wallet dropped by ${usd(-weekChangeUsd)} last week.`;
}

/** "2 buys and 1 sell" / "No trades". */
export function tradesLine(buys: number, sells: number): string {
  if (buys + sells === 0) return 'No trades';
  const part = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
  if (!sells) return part(buys, 'buy');
  if (!buys) return part(sells, 'sell');
  return `${part(buys, 'buy')} and ${part(sells, 'sell')}`;
}

/** Monday (UTC) is recap day: the Home card says "New" and the recap opens once. */
export function isRecapDay(now: Date, previewMonday = false): boolean {
  return previewMonday || now.getUTCDay() === 1;
}

/** Open the recap on its own only on recap day, and only for a week this device has not opened yet. */
export function shouldAutoOpenRecap(
  weekStart: string,
  shown: string | null,
  now: Date,
  previewMonday = false,
): boolean {
  return isRecapDay(now, previewMonday) && shown !== weekStart;
}

/** The safety level as the badge a beginner reads. */
export function safetyBadge(level: string): {
  label: string;
  tone: 'good' | 'warn' | 'neutral';
} {
  if (level === 'trusted' || level === 'ok')
    return { label: 'Looks safe', tone: 'good' };
  if (level === 'caution') return { label: 'Be careful', tone: 'warn' };
  return { label: 'Not checked', tone: 'neutral' };
}

/** "$66.70 · 77 transfers", or just "12 transfers" when the tokens have no known price. */
export function transfersLine(
  m: { count: number; valueUsd: number },
  none: string,
): string {
  if (!m.count) return none;
  const n = `${m.count} transfer${m.count === 1 ? '' : 's'}`;
  return m.valueUsd >= 0.01 ? `${usd(m.valueUsd)} · ${n}` : n;
}
