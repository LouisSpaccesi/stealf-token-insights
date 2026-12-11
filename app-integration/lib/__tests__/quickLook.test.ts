import { describe, expect, it } from 'vitest';
import type { TokenSafety } from '../../api/insights';
import {
  activityLine,
  ownersLine,
  quickLook,
  safetyLine,
  youLine,
} from '../quickLook';

const safety = (over: Partial<TokenSafety>): TokenSafety => ({
  mint: 'M',
  level: 'ok',
  flags: [],
  score: 80,
  verified: true,
  holders: 1000,
  top10Percent: 20,
  devHoldingPercent: null,
  mintAuthority: false,
  freezeAuthority: false,
  honeypot: false,
  liquidityUsd: null,
  firstPoolAt: null,
  buys24h: null,
  sells24h: null,
  ...over,
});
const trades = (buy: number, sell: number) => ({
  available: true as const,
  trades: [
    ...Array.from({ length: 3 }, () => ({
      kind: 'buy' as const,
      volumeUsd: buy / 3,
    })),
    ...Array.from({ length: 3 }, () => ({
      kind: 'sell' as const,
      volumeUsd: sell / 3,
    })),
  ].map((t, i) => ({
    ...t,
    tokenAmount: 1,
    priceUsd: 1,
    at: '2026-12-09T00:00:00Z',
    txHash: `t${i}`,
    trader: 'x',
    dex: null,
  })),
});

describe('quick look', () => {
  it('answers is it safe in plain words', () => {
    expect(safetyLine(safety({}))?.answer).toBe(
      'Looks safe. No red flags found.',
    );
    expect(
      safetyLine(safety({ level: 'danger', flags: ['honeypot'] }))?.tone,
    ).toBe('bad');
    expect(safetyLine(safety({ level: 'unknown' }))?.answer).toMatch(
      /Not enough data/,
    );
  });

  it('reads who is buying from the trade volume', () => {
    expect(activityLine(trades(300, 100))?.answer).toMatch(
      /buying than selling/,
    );
    expect(activityLine(trades(100, 300))?.answer).toMatch(
      /selling than buying/,
    );
    expect(activityLine(trades(100, 100))?.answer).toMatch(/balanced/);
    expect(activityLine({ available: false })).toBeNull();
  });

  it('turns holder concentration into a risk sentence', () => {
    const h = (p: number[]) => ({
      available: true as const,
      updatedAt: null,
      holders: p.map((percentage, i) => ({
        rank: i + 1,
        address: `a${i}`,
        label: null,
        percentage,
        valueUsd: null,
      })),
    });
    expect(ownersLine(h([30, 25]))?.tone).toBe('warn');
    expect(ownersLine(h([10, 20]))?.tone).toBe('neutral');
    expect(ownersLine(h([5, 5]))?.answer).toBe('Ownership is well spread out.');
  });

  it("says how the user is doing and skips what's missing", () => {
    const pnl = {
      available: true as const,
      realizedUsd: 0,
      unrealizedUsd: 20,
      tokens: [
        {
          mint: 'M',
          symbol: 'X',
          realizedUsd: 0,
          unrealizedUsd: 20.33,
          averageBuyUsd: 1,
        },
      ],
    };
    expect(youLine(pnl, 'M')?.answer).toBe(
      "You're up $20.33 on what you hold.",
    );
    expect(youLine(pnl, 'OTHER')).toBeNull();
    expect(
      quickLook({ mint: 'M', safety: safety({}), pnl }).map((l) => l.key),
    ).toEqual(['safety', 'you']);
  });
});
