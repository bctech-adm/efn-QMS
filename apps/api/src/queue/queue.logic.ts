/** Pure queue rules, kept free of DB access so they are easy to test. */

export type CallMode = 'sequential' | 'by_pax' | 'batch';

export interface WaitingItem {
  id: number;
  pax: number | null;
  sortKey: number;
}

/** Calendar date (YYYY-MM-DD) in the store's timezone. */
export function businessDate(now: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

export function ticketNumber(code: string, seq: number): string {
  return `${code}${String(seq).padStart(3, '0')}`;
}

export function initialSortKey(seq: number): number {
  return seq * 1000;
}

/**
 * Sort key that places a re-entered ticket `offset` places after the head
 * of `waiting` (already ordered by sortKey). Falls back to the end of the line.
 */
export function reentrySortKey(
  waiting: WaitingItem[],
  offset: number,
  fallback: number,
): number {
  if (waiting.length === 0) return fallback;
  if (offset <= 0) return waiting[0].sortKey - 1;
  if (offset >= waiting.length)
    return waiting[waiting.length - 1].sortKey + 1000;
  return (waiting[offset - 1].sortKey + waiting[offset].sortKey) / 2;
}

/**
 * Suggest which waiting tickets to call for a free table of `size` seats.
 * - sequential: first ticket that fits
 * - by_pax: best fit (pax = size or size-1), else first that fits
 * - batch: in order, as many as fit in `size` seats in total
 * Without a size (Take Away) the head of the line is suggested.
 */
export function suggest(
  waiting: WaitingItem[],
  mode: CallMode,
  size?: number,
): number[] {
  if (!size) return waiting.length ? [waiting[0].id] : [];
  const fits = (w: WaitingItem) => (w.pax ?? 1) <= size;
  if (mode === 'batch') {
    const out: number[] = [];
    let used = 0;
    for (const w of waiting) {
      const pax = w.pax ?? 1;
      if (used + pax <= size) {
        out.push(w.id);
        used += pax;
      }
    }
    return out;
  }
  if (mode === 'by_pax') {
    const best = waiting.find((w) => fits(w) && (w.pax ?? 1) >= size - 1);
    if (best) return [best.id];
  }
  const first = waiting.find(fits);
  return first ? [first.id] : [];
}

/** Indonesian mobile number → `62…` digits, or null when invalid. */
export function normalizePhone(input: string): string | null {
  let d = input.replace(/[^\d+]/g, '');
  if (d.startsWith('+')) d = d.slice(1);
  if (d.startsWith('0')) d = '62' + d.slice(1);
  else if (d.startsWith('8')) d = '62' + d;
  return /^628\d{7,12}$/.test(d) ? d : null;
}

export type TicketStatus =
  'waiting' | 'called' | 'done' | 'missed' | 'cancelled';
export type StaffAction =
  'call' | 'recall' | 'done' | 'missed' | 'reenter' | 'cancel';

const allowedFrom: Record<StaffAction, TicketStatus[]> = {
  call: ['waiting'],
  recall: ['called'],
  done: ['called'],
  missed: ['called'],
  reenter: ['missed'],
  cancel: ['waiting', 'called'],
};

export function canApply(action: StaffAction, status: TicketStatus): boolean {
  return allowedFrom[action].includes(status);
}
