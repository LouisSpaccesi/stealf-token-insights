import { describe, expect, it } from 'vitest';
import type { TokenSafety, WalletPnl } from '../../api/insights';
import { signedUsd, tokenPnlRow, walletPnlSummary } from '../pnlView';
import { ageLabel, safetyView } from '../safetyView';

const base: TokenSafety = {
  mint: 'M',
  level: 'ok',
  flags: [],
  score: 73,
  verified: true,
  holders: 19901,
  top10Percent: 33,
  devHoldingPercent: 0,
  mintAuthority: false,
  freezeAuthority: false,
  honeypot: null,
  liquidityUsd: 1_670_293,
  firstPoolAt: '2025-08-11T04:09:47Z',
  buys24h: 156,
  sells24h: 98,
};

describe('safetyView', () => {
  it('reads a healthy token as low risk with its facts', () => {
    const v = safetyView(base);
    expect(v.label).toBe('Low risk');
    expect(v.tone).toBe('good');
    expect(v.details).toContain('19,901 holders');
    expect(v.details).toContain('$1.7M of liquidity');
    expect(v.details).toContain('156 buys and 98 sells in 24h');
  });
  it('leads with the most serious reason', () => {
    const v = safetyView({
      ...base,
      level: 'danger',
      flags: ['freeze_authority', 'few_holders'],
    });
    expect(v.tone).toBe('bad');
    expect(v.summary).toBe(
      'The issuer can freeze your balance. Swapping into it is risky.',
    );
    expect(v.details[0]).toBe('The issuer can freeze your balance');
    expect(v.headline).toBe('the issuer can freeze your balance');
  });
  it('says so when there is no data', () => {
    expect(
      safetyView({ ...base, level: 'unknown', flags: ['not_indexed'] }).label,
    ).toBe('Unknown');
  });
  it('shows listed tokens as listed', () => {
    expect(safetyView({ ...base, level: 'trusted' }).label).toBe(
      'Listed by Stealf',
    );
  });
});

const pnl: WalletPnl = {
  available: true,
  realizedUsd: 120.5,
  unrealizedUsd: -30.25,
  tokens: [
    {
      mint: 'M1',
      symbol: 'AAA',
      realizedUsd: 100,
      unrealizedUsd: -30.25,
      averageBuyUsd: 0.000225,
    },
  ],
};

describe('ageLabel', () => {
  const now = Date.parse('2026-12-01T00:00:00Z');
  it('reads days, months and years', () => {
    expect(ageLabel('2026-11-30T12:00:00Z', now)).toBe('less than a day');
    expect(ageLabel('2026-11-28T00:00:00Z', now)).toBe('3 days');
    expect(ageLabel('2026-09-15T00:00:00Z', now)).toBe('2 months');
    expect(ageLabel('2023-12-01T00:00:00Z', now)).toBe('3 years');
  });
});

describe('pnl views', () => {
  it('formats signed dollars', () => {
    expect(signedUsd(1234.5)).toBe('+$1,234.50');
    expect(signedUsd(-3)).toBe('−$3.00');
  });
  it('builds the token row', () => {
    expect(tokenPnlRow(pnl, 'M1')).toEqual({
      value: '−$30.25',
      tone: 'loss',
      sub: '+$100.00 on sales · avg buy $0.000225',
    });
    expect(tokenPnlRow(pnl, 'other')).toBeNull();
  });
  it('hides everything when the plan is gone', () => {
    expect(tokenPnlRow({ available: false }, 'M1')).toBeNull();
    expect(walletPnlSummary({ available: false })).toBeNull();
  });
  it('summarises the wallet', () => {
    expect(walletPnlSummary(pnl)).toEqual({
      unrealized: '−$30.25',
      realized: '+$120.50',
      tone: 'loss',
    });
  });
});
