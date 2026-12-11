import { describe, expect, it } from 'vitest';
import {
  compactAmount,
  compactUsd,
  holderShare,
  holdersSummary,
  shortAddress,
  timeAgo,
  tradesSummary,
} from '../activityView';

describe('activity view', () => {
  it('shortens addresses and amounts for a dense list', () => {
    expect(shortAddress('9bMpgMNPYqoYNixeQzWhhyazgJVB9ouUdayZEFoUABfX')).toBe(
      '9bMp…ABfX',
    );
    expect(compactAmount(1_234_567)).toBe('1.2M');
    expect(compactAmount(45_300)).toBe('45.3K');
    expect(compactAmount(820)).toBe('820');
    expect(compactUsd(151.42)).toBe('$151');
    expect(compactUsd(12_400)).toBe('$12.4K');
    expect(compactUsd(0.4)).toBe('<$1');
  });

  it('reads time and shares in plain words', () => {
    const now = Date.parse('2026-12-09T15:00:00Z');
    expect(timeAgo('2026-12-09T14:59:55Z', now)).toBe('now');
    expect(timeAgo('2026-12-09T14:48:00Z', now)).toBe('12m');
    expect(timeAgo('2026-12-09T12:00:00Z', now)).toBe('3h');
    expect(holderShare(20)).toBe('20%');
    expect(holderShare(4.9069)).toBe('4.9%');
    expect(holdersSummary([20, 18.9, 5.7])).toBe(
      'The top 3 wallets hold 45% of the supply.',
    );
    expect(
      tradesSummary([
        { kind: 'buy', volumeUsd: 150 },
        { kind: 'sell', volumeUsd: 50 },
      ]),
    ).toBe('75% of the recent volume is buying.');
    expect(holdersSummary([])).toBeNull();
  });
});
