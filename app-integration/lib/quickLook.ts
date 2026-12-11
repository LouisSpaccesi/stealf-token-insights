/** The token page's "Quick look": four plain sentences a crypto beginner can act on, from CoinGecko data. */
import type {
  TokenHolders,
  TokenSafety,
  TokenTrades,
  WalletPnl,
} from '../api/insights';
import { safetyView } from './safetyView';

export type QuickTone = 'good' | 'neutral' | 'warn' | 'bad';
export type QuickLine = {
  key: 'safety' | 'activity' | 'owners' | 'you';
  question: string;
  answer: string;
  tone: QuickTone;
};

const MIN_TRADES = 5;

export function safetyLine(s: TokenSafety | undefined): QuickLine | null {
  if (!s) return null;
  const v = safetyView(s);
  const reason = v.headline.charAt(0).toUpperCase() + v.headline.slice(1);
  const answer =
    s.level === 'trusted' || s.level === 'ok'
      ? 'Looks safe. No red flags found.'
      : s.level === 'caution'
        ? `Be careful. ${reason}.`
        : s.level === 'danger'
          ? `Risky. ${reason}.`
          : 'Not enough data yet. Double-check before you buy.';
  return { key: 'safety', question: 'Is it safe?', answer, tone: v.tone };
}

export function activityLine(t: TokenTrades | undefined): QuickLine | null {
  if (!t?.available || t.trades.length < MIN_TRADES) return null;
  const total = t.trades.reduce((a, x) => a + x.volumeUsd, 0);
  if (total <= 0) return null;
  const buyShare =
    t.trades
      .filter((x) => x.kind === 'buy')
      .reduce((a, x) => a + x.volumeUsd, 0) / total;
  if (buyShare >= 0.6)
    return {
      key: 'activity',
      question: 'What are people doing?',
      answer: 'More people are buying than selling right now.',
      tone: 'good',
    };
  if (buyShare <= 0.4)
    return {
      key: 'activity',
      question: 'What are people doing?',
      answer: 'More people are selling than buying right now.',
      tone: 'warn',
    };
  return {
    key: 'activity',
    question: 'What are people doing?',
    answer: 'Buying and selling are balanced right now.',
    tone: 'neutral',
  };
}

export function ownersLine(h: TokenHolders | undefined): QuickLine | null {
  if (!h?.available || h.holders.length === 0) return null;
  const top = h.holders.reduce((a, x) => a + x.percentage, 0);
  if (top >= 50)
    return {
      key: 'owners',
      question: 'Who owns it?',
      answer: 'A few wallets own most of it, so the price can swing a lot.',
      tone: 'warn',
    };
  if (top >= 25)
    return {
      key: 'owners',
      question: 'Who owns it?',
      answer: 'A handful of big wallets own a large part of it.',
      tone: 'neutral',
    };
  return {
    key: 'owners',
    question: 'Who owns it?',
    answer: 'Ownership is well spread out.',
    tone: 'good',
  };
}

export function youLine(
  p: WalletPnl | undefined,
  mint: string,
): QuickLine | null {
  if (!p?.available) return null;
  const row = p.tokens.find((x) => x.mint === mint);
  const u = row?.unrealizedUsd;
  if (u === null || u === undefined || Math.abs(u) < 0.01) return null;
  const amount = `$${Math.abs(u).toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 })}`;
  return u > 0
    ? {
        key: 'you',
        question: 'How am I doing?',
        answer: `You're up ${amount} on what you hold.`,
        tone: 'good',
      }
    : {
        key: 'you',
        question: 'How am I doing?',
        answer: `You're down ${amount} on what you hold.`,
        tone: 'bad',
      };
}

export function quickLook(input: {
  mint: string;
  safety?: TokenSafety;
  trades?: TokenTrades;
  holders?: TokenHolders;
  pnl?: WalletPnl;
}): QuickLine[] {
  return [
    safetyLine(input.safety),
    activityLine(input.trades),
    ownersLine(input.holders),
    youLine(input.pnl, input.mint),
  ].filter((x): x is QuickLine => x !== null);
}
