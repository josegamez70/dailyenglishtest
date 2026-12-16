import { bankChallengeIndex } from './exerciseBank.ts';
import { freshKey } from './challengeFresh.ts';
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

/** Today's bank reading can be replaced until someone starts. Yesterday's row stays. */
export function shouldReplaceBankReading(input: {
  source: string;
  day: string;
  today: string;
  hasAttempt: boolean;
  /** A preview rehearsal may replace a bank row on a far-future day. */
  allowOtherDay?: boolean;
}): boolean {
  if (input.source !== 'bank' || input.hasAttempt) return false;
  return input.allowOtherDay === true || input.day === input.today;
}

/** Preview and local runs only. Production must not expose this. */
export function rehearsalAllowed(context: string | undefined): boolean {
  return (context ?? '').trim().toLowerCase() !== 'production';
}

export function rehearsalDayOk(day: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(day) && day >= '2099-01-01';
}

export const READING_SERVED_DAYS = 60;
export const SKILL_SERVED_DAYS = 30;

export type ServedMark = {
  day: string;
  id: string;
  title: string;
  opening: string;
};

export function openingKey(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
}

export function tokenOverlap(left: string, right: string): number {
  const words = (text: string) => new Set(
    text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').split(' ').filter((word) => word.length > 2),
  );
  const a = words(left.slice(0, 280));
  const b = words(right.slice(0, 280));
  if (!a.size || !b.size) return 0;
  let shared = 0;
  for (const word of a) if (b.has(word)) shared += 1;
  return shared / Math.min(a.size, b.size);
}

export function contentKeys(text: string): string[] {
  return text.split('\n').map((line) => openingKey(line)).filter((key) => key.length >= 20);
}

/** Item sentences, not the instruction. Order uses the chunks; a gap uses the filled answer. */
export function grammarItemText(item: {
  kind?: string;
  prompt?: string;
  chunks?: readonly string[];
  left?: readonly string[];
  right?: readonly string[];
  keyword?: string;
  correctAnswer?: string;
}): string {
  if (item.kind === 'order' && item.chunks?.length) return item.chunks.join(' ');
  if (item.kind === 'match') return [...(item.left ?? []), ...(item.right ?? [])].join(' ');
  if (item.kind === 'rewrite') return [item.prompt, item.keyword, item.correctAnswer].filter(Boolean).join(' ');
  const prompt = (item.prompt ?? '').replace(/\s+/g, ' ').trim();
  const answer = (item.correctAnswer ?? '').replace(/\s+/g, ' ').trim();
  if (answer && /_+/.test(prompt)) return prompt.replace(/_+/g, answer);
  return [prompt, answer].filter(Boolean).join(' ');
}

export function grammarSetOpening(items: readonly Parameters<typeof grammarItemText>[0][]): string {
  return items.map((item) => grammarItemText(item)).filter(Boolean).join('\n');
}

export function sameServedPiece(candidate: { id: string; title: string; opening: string }, recent: ServedMark, near: boolean): boolean {
  if (candidate.id && recent.id && candidate.id === recent.id) return true;
  if (!near && freshKey(candidate.title) && freshKey(candidate.title) === freshKey(recent.title)) return true;
  if (!near) return false;
  const left = contentKeys(candidate.opening);
  const right = new Set(contentKeys(recent.opening));
  if (left.some((key) => right.has(key))) return true;
  return tokenOverlap(candidate.opening, recent.opening) >= 0.8;
}

export function servedInWindow(day: string, served: readonly ServedMark[], windowDays: number): ServedMark[] {
  const begin = shiftMadridDay(day, -windowDays);
  return served.filter((item) => item.day >= begin && item.day < day);
}

/**
 * Prefer a piece that was not served in the window.
 * When every piece was served, use the one served least recently.
 */
export function pickLeastServed<T>(input: {
  day: string;
  rows: readonly T[];
  id: (row: T) => string;
  title: (row: T) => string;
  opening: (row: T) => string;
  usable: (row: T) => boolean;
  served: readonly ServedMark[];
  windowDays: number;
  near: boolean;
  /** Window ends on this day. A rehearsal can use real history while saving a future day. */
  servedThrough?: string;
}): T | null {
  const usable = input.rows.filter(input.usable);
  if (!usable.length) return null;
  const through = input.servedThrough ?? input.day;
  const recent = servedInWindow(through, input.served, input.windowDays);
  const lastDay = new Map<string, string>();
  for (const item of input.served) {
    if (item.day >= through || !item.id) continue;
    const prev = lastDay.get(item.id);
    if (!prev || item.day > prev) lastDay.set(item.id, item.day);
  }
  const blocked = (row: T) => recent.some((item) => sameServedPiece({
    id: input.id(row),
    title: input.title(row),
    opening: input.opening(row),
  }, item, input.near));
  const fresh = usable.filter((row) => !blocked(row));
  const pool = fresh.length ? fresh : usable;
  let best: T | null = null;
  let bestKey = '';
  pool.forEach((row, index) => {
    const seen = lastDay.get(input.id(row)) ?? '';
    const key = `${seen || '0000-00-00'}|${String(index).padStart(4, '0')}`;
    if (!best || key < bestKey) {
      best = row;
      bestKey = key;
    }
  });
  return best;
}
