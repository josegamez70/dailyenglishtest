import { bankChallengeIndex } from './exerciseBank.ts';
import { shiftMadridDay } from './tasks.ts';

/** Earlier Madrid days remembered when a new day chooses the least recently used piece. */
export const CHALLENGE_HISTORY_DAYS = 21;

/**
 * Pieces for this date and earlier stay on the original hash.
 * Later dates prefer a piece that has been resting longer.
 */
export const CHALLENGE_DEDUP_AFTER = '2026-12-04';

/** The bank row for one day. Days through 2026-12-04 keep the original walk. */
export function pickChallengeRow<T>(input: {
  day: string;
  level: string;
  kind: 'reading' | 'listening' | 'grammar';
  rows: readonly T[];
  id: (row: T) => string;
  usable: (row: T) => boolean;
}): T | null {
  if (!input.rows.length) return null;
  const cache = new Map<string, string>();
  const firstNew = shiftMadridDay(CHALLENGE_DEDUP_AFTER, 1);
  const begin = input.day > CHALLENGE_DEDUP_AFTER ? shiftMadridDay(firstNew, -CHALLENGE_HISTORY_DAYS) : input.day;
  let cursor = begin;
  while (cursor <= input.day) {
    choose(cursor);
    if (cursor === input.day) break;
    cursor = shiftMadridDay(cursor, 1);
  }
  const ident = cache.get(input.day) ?? '';
  if (!ident) return null;
  return input.rows.find((row) => input.usable(row) && input.id(row) === ident) ?? null;

  function choose(day: string): void {
    if (cache.has(day)) return;
    const start = bankChallengeIndex(day, input.level, input.kind, input.rows.length);
    const lastUsed = new Map<string, string>();
    if (day > CHALLENGE_DEDUP_AFTER) {
      for (let back = 1; back <= CHALLENGE_HISTORY_DAYS; back += 1) {
        const previousDay = shiftMadridDay(day, -back);
        const used = cache.get(previousDay);
        if (used && !lastUsed.has(used)) lastUsed.set(used, previousDay);
      }
    }
    let best: { ident: string; key: string } | null = null;
    for (let step = 0; step < input.rows.length; step += 1) {
      const row = input.rows[(start + step) % input.rows.length];
      if (!input.usable(row)) continue;
      const ident = input.id(row);
      if (day <= CHALLENGE_DEDUP_AFTER) {
        cache.set(day, ident);
        return;
      }
      const seenOn = lastUsed.get(ident);
      const key = `${seenOn ? `1${seenOn}` : '0'}|${String(step).padStart(4, '0')}`;
      if (!best || key < best.key) best = { ident, key };
    }
    cache.set(day, best?.ident ?? '');
  }
}
