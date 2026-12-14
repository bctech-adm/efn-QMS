import {
  businessDate,
  canApply,
  normalizePhone,
  reentrySortKey,
  suggest,
  ticketNumber,
  type WaitingItem,
} from './queue.logic.js';

const w = (
  id: number,
  pax: number | null,
  sortKey = id * 1000,
): WaitingItem => ({ id, pax, sortKey });

describe('businessDate', () => {
  it('uses the store timezone, not UTC', () => {
    // 2026-12-15 18:30 UTC is already 16 Dec in Jakarta (UTC+7)
    expect(businessDate(new Date('2026-12-15T18:30:00Z'), 'Asia/Jakarta')).toBe(
      '2026-12-16',
    );
    expect(businessDate(new Date('2026-12-15T16:59:00Z'), 'Asia/Jakarta')).toBe(
      '2026-12-15',
    );
  });
});

describe('ticketNumber', () => {
  it('pads to three digits', () => {
    expect(ticketNumber('OK', 1)).toBe('OK001');
    expect(ticketNumber('OK', 1234)).toBe('OK1234');
  });
});

describe('reentrySortKey', () => {
  const line = [w(1, 2), w(2, 2), w(3, 2)];
  it('lands after `offset` tickets', () => {
    const key = reentrySortKey(line, 2, 0);
    expect(key).toBeGreaterThan(2000);
    expect(key).toBeLessThan(3000);
  });
  it('goes to the head with offset 0', () => {
    expect(reentrySortKey(line, 0, 0)).toBeLessThan(1000);
  });
  it('goes to the end when the line is shorter than offset', () => {
    expect(reentrySortKey(line, 5, 0)).toBeGreaterThan(3000);
  });
  it('uses the fallback for an empty line', () => {
    expect(reentrySortKey([], 3, 42)).toBe(42);
  });
});

describe('suggest', () => {
  const line = [w(1, 6), w(2, 4), w(3, 2), w(4, 3)];
  it('sequential: first that fits', () => {
    expect(suggest(line, 'sequential', 4)).toEqual([2]);
  });
  it('by_pax: best fit first', () => {
    expect(suggest(line, 'by_pax', 3)).toEqual([3]);
    expect(suggest([w(1, 1), w(2, 4)], 'by_pax', 4)).toEqual([2]);
  });
  it('by_pax: falls back to first that fits', () => {
    expect(suggest([w(1, 1), w(2, 6)], 'by_pax', 4)).toEqual([1]);
  });
  it('batch: fills seats in order', () => {
    expect(suggest(line, 'batch', 9)).toEqual([1, 3]); // 6 + 2, then 4 and 3 no longer fit
    expect(suggest(line, 'batch', 10)).toEqual([1, 2]);
  });
  it('no size: head of the line', () => {
    expect(suggest([w(7, null), w(8, null)], 'sequential')).toEqual([7]);
  });
  it('nothing fits', () => {
    expect(suggest([w(1, 6)], 'sequential', 2)).toEqual([]);
  });
});

describe('normalizePhone', () => {
  it.each([
    ['0812-3456-7890', '6281234567890'],
    ['+62 812 3456 7890', '6281234567890'],
    ['81234567890', '6281234567890'],
  ])('%s → %s', (input, out) => expect(normalizePhone(input)).toBe(out));
  it.each(['12345', '021555123', 'abc'])('rejects %s', (input) =>
    expect(normalizePhone(input)).toBeNull(),
  );
});

describe('canApply', () => {
  it('allows only valid transitions', () => {
    expect(canApply('call', 'waiting')).toBe(true);
    expect(canApply('call', 'called')).toBe(false);
    expect(canApply('reenter', 'missed')).toBe(true);
    expect(canApply('done', 'waiting')).toBe(false);
    expect(canApply('cancel', 'done')).toBe(false);
  });
});
