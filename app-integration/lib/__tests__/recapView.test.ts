import { describe, expect, it } from 'vitest';
import {
  isRecapDay,
  percent,
  shouldAutoOpenRecap,
  recapHeadline,
  safetyBadge,
  toneOf,
  tradesLine,
  transfersLine,
  usd,
  weekLabel,
} from '../recapView';

describe('recap view', () => {
  it('labels the week with its last day, not the exclusive end', () => {
    expect(
      weekLabel('2026-11-30T00:00:00.000Z', '2026-12-07T00:00:00.000Z'),
    ).toBe('Nov 30 – Dec 6');
  });

  it('writes money and moves for a beginner', () => {
    expect(usd(1240.5)).toBe('$1,240.50');
    expect(usd(-3.1, true)).toBe('-$3.10');
    expect(usd(3.1, true)).toBe('+$3.10');
    expect(percent(12.44)).toBe('+12.4%');
    expect(percent(null)).toBe('');
    expect(toneOf(-0.2)).toBe('loss');
    expect(recapHeadline(-320.9)).toBe(
      'Your wallet dropped by $320.90 last week.',
    );
    expect(recapHeadline(42)).toBe('Your wallet grew by $42.00 last week.');
    expect(recapHeadline(0)).toBe('Your wallet held steady last week.');
    expect(tradesLine(2, 1)).toBe('2 buys and 1 sell');
    expect(tradesLine(0, 0)).toBe('No trades');
  });

  it('flags Mondays and reads safety as a badge', () => {
    expect(isRecapDay(new Date('2026-12-07T08:00:00Z'))).toBe(true);
    expect(isRecapDay(new Date('2026-12-10T08:00:00Z'))).toBe(false);
    expect(safetyBadge('ok').label).toBe('Looks safe');
    expect(safetyBadge('caution').tone).toBe('warn');
  });

  it('opens the recap once on Monday, every day in preview', () => {
    const mon = new Date('2026-12-07T08:00:00Z');
    const thu = new Date('2026-12-10T08:00:00Z');
    expect(shouldAutoOpenRecap('W1', null, mon)).toBe(true);
    expect(shouldAutoOpenRecap('W1', 'W1', mon)).toBe(false);
    expect(shouldAutoOpenRecap('W1', null, thu)).toBe(false);
    expect(shouldAutoOpenRecap('W1', null, thu, true)).toBe(true);
    expect(isRecapDay(thu, true)).toBe(true);
  });
});

describe('transfers line', () => {
  it('names the count when the value is unknown', () => {
    expect(transfersLine({ count: 77, valueUsd: 66.7 }, 'Nothing sent')).toBe(
      '$66.70 · 77 transfers',
    );
    expect(transfersLine({ count: 12, valueUsd: 0 }, 'x')).toBe('12 transfers');
    expect(transfersLine({ count: 0, valueUsd: 0 }, 'Nothing received')).toBe(
      'Nothing received',
    );
  });
});
