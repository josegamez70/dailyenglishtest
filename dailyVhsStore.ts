import type { SupabaseClient } from '@supabase/supabase-js';
import { bankUnavailable } from './exerciseBank.ts';
import { generateDailyVhsJson } from './api/generate.ts';
import {
  archivedDailyVhs,
  chooseDailyVhsGenre,
  dailyAvoidWindow,
  dailyVhsRetryDue,
  generateDailyVhs,
  playableVhsTape,
  type DailyVhsAttempt,
  type VhsShelfCard,
} from './dailyVhs.ts';
import type { VhsTape } from './data/vhsTapes.ts';

export type StoredDailyVhs = {
  day: string;
  source: 'generated' | 'skipped';
  tape: VhsTape | null;
  genre: string;
  level: string;
  retryAt: string;
};

type Row = {
  source: string;
  payload: unknown;
  created_at: string;
};

const PENDING_MS = 45_000;

function payloadOf(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? value as Record<string, unknown> : {};
}

export function storedDailyVhs(day: string, row: Row | null): StoredDailyVhs | null {
  if (!row || (row.source !== 'generated' && row.source !== 'skipped')) return null;
  const payload = payloadOf(row.payload);
  const tape = row.source === 'generated'
    ? playableVhsTape(payload.tape ?? payload, { day, genre: String(payload.genre ?? ''), level: payload.level === 'B2' || payload.level === 'C1' ? payload.level : 'B1' })
    : null;
  return {
    day,
    source: row.source,
    tape,
    genre: typeof payload.genre === 'string' ? payload.genre : tape?.genre ?? '',
    level: typeof payload.level === 'string' ? payload.level : tape?.level ?? '',
    retryAt: typeof payload.retryAt === 'string' ? payload.retryAt : row.created_at,
  };
}

async function readRow(admin: SupabaseClient, day: string): Promise<{ row: Row | null; missing: boolean }> {
  const result = await admin
    .from('daily_vhs_tapes')
    .select('source, payload, created_at')
    .eq('madrid_day', day)
    .maybeSingle();
  if (result.error) return { row: null, missing: bankUnavailable(result.error) };
  return { row: (result.data ?? null) as Row | null, missing: false };
}

async function claim(admin: SupabaseClient, day: string): Promise<'owner' | 'busy' | 'missing'> {
  const inserted = await admin.from('daily_vhs_tapes').insert({
    madrid_day: day,
    source: 'pending',
    payload: {},
  }).select('madrid_day');
  if (!inserted.error) return 'owner';
  if (bankUnavailable(inserted.error)) return 'missing';
  const stale = new Date(Date.now() - PENDING_MS).toISOString();
  const taken = await admin
    .from('daily_vhs_tapes')
    .update({ created_at: new Date().toISOString() })
    .eq('madrid_day', day)
    .eq('source', 'pending')
    .lt('created_at', stale)
    .select('madrid_day');
  if (taken.error) return bankUnavailable(taken.error) ? 'missing' : 'busy';
  if (Array.isArray(taken.data) && taken.data.length > 0) return 'owner';
  const retried = await admin
    .from('daily_vhs_tapes')
    .update({ source: 'pending', payload: {}, created_at: new Date().toISOString() })
    .eq('madrid_day', day)
    .eq('source', 'skipped')
    .select('madrid_day');
  if (retried.error) return bankUnavailable(retried.error) ? 'missing' : 'busy';
  return Array.isArray(retried.data) && retried.data.length > 0 ? 'owner' : 'busy';
}

async function recentStored(admin: SupabaseClient, day: string): Promise<{ genres: string[]; titles: string[] }> {
  const days = new Set(dailyAvoidWindow(day));
  const result = await admin
    .from('daily_vhs_tapes')
    .select('madrid_day, payload')
    .order('madrid_day', { ascending: false })
    .limit(200);
  if (result.error || !Array.isArray(result.data)) return { genres: [], titles: [] };
  const genres: string[] = [];
  const titles: string[] = [];
  for (const item of result.data) {
    const row = item as { madrid_day?: string; payload?: unknown };
    const dayKey = String(row.madrid_day ?? '').slice(0, 10);
    if (!days.has(dayKey)) continue;
    const payload = payloadOf(row.payload);
    if (typeof payload.genre === 'string') genres.push(payload.genre);
    const tape = payload.tape && typeof payload.tape === 'object' ? payload.tape as { title?: unknown } : null;
    if (typeof tape?.title === 'string') titles.push(tape.title);
  }
  return { genres, titles };
}

async function save(admin: SupabaseClient, day: string, source: 'generated' | 'skipped', payload: Record<string, unknown>): Promise<void> {
  await admin
    .from('daily_vhs_tapes')
    .update({ source, payload, created_at: new Date().toISOString() })
    .eq('madrid_day', day);
}

/** One shared tape for the Madrid day. A pending row keeps a second request from generating too. */
export async function ensureDailyVhs(input: {
  admin: SupabaseClient;
  day: string;
  apiKey: string;
  attempts?: number;
  deadline: number;
  retrySkipped?: boolean;
}): Promise<{ tape: StoredDailyVhs | null; missing: boolean; created: boolean; attempts: DailyVhsAttempt[] }> {
  const current = await readRow(input.admin, input.day);
  if (current.missing) return { tape: null, missing: true, created: false, attempts: [] };
  const saved = storedDailyVhs(input.day, current.row);
  if (saved?.source === 'generated' && saved.tape) return { tape: saved, missing: false, created: false, attempts: [] };
  if (saved?.source === 'skipped') {
    const ready = dailyVhsRetryDue(saved.retryAt) || (input.retrySkipped === true && dailyVhsRetryDue(saved.retryAt, Date.now(), 90_000));
    if (!ready) return { tape: saved, missing: false, created: false, attempts: [] };
  }
  if (!input.apiKey) return { tape: saved, missing: false, created: false, attempts: [] };
  const owner = await claim(input.admin, input.day);
  if (owner === 'missing') return { tape: null, missing: true, created: false, attempts: [] };
  if (owner === 'busy') {
    const again = await readRow(input.admin, input.day);
    return { tape: storedDailyVhs(input.day, again.row), missing: again.missing, created: false, attempts: [] };
  }
  const recent = await recentStored(input.admin, input.day);
  const generated = await generateDailyVhs({
    day: input.day,
    recentGenres: recent.genres,
    avoidTitles: recent.titles,
    attempts: input.attempts,
    complete: (prompt) => generateDailyVhsJson(input.apiKey, prompt, input.deadline),
  });
  if (!generated.ok) {
    const retryAt = new Date().toISOString();
    await save(input.admin, input.day, 'skipped', {
      problems: generated.problems,
      attempts: generated.attempts,
      genre: chooseDailyVhsGenre(input.day, recent.genres),
      retryAt,
    });
    console.log(JSON.stringify({
      dailyVhs: 'skipped',
      day: input.day,
      problems: generated.problems,
      attempts: generated.attempts,
    }));
    return {
      tape: { day: input.day, source: 'skipped', tape: null, genre: '', level: '', retryAt },
      missing: false,
      created: true,
      attempts: generated.attempts,
    };
  }
  const payload = {
    genre: generated.genre,
    level: generated.level,
    coverId: generated.tape.coverId,
    tape: generated.tape,
  };
  await save(input.admin, input.day, 'generated', payload);
  return {
    tape: {
      day: input.day,
      source: 'generated',
      tape: generated.tape,
      genre: generated.genre,
      level: generated.level,
      retryAt: '',
    },
    missing: false,
    created: true,
    attempts: generated.attempts,
  };
}

type ArchiveRow = {
  madrid_day?: string;
  source?: string;
  payload?: unknown;
};

async function generatedRows(admin: SupabaseClient): Promise<{ rows: ArchiveRow[]; missing: boolean }> {
  const rows: ArchiveRow[] = [];
  const page = 500;
  for (let from = 0; from < 5000; from += page) {
    const result = await admin
      .from('daily_vhs_tapes')
      .select('madrid_day, source, payload')
      .eq('source', 'generated')
      .order('madrid_day', { ascending: false })
      .range(from, from + page - 1);
    if (result.error) return { rows: [], missing: bankUnavailable(result.error) };
    const batch = Array.isArray(result.data) ? result.data as ArchiveRow[] : [];
    rows.push(...batch);
    if (batch.length < page) break;
  }
  return { rows, missing: false };
}

/** Past generated tapes only. Skipped, pending, and today's rows stay out. */
export async function listArchivedDailyVhs(admin: SupabaseClient, today: string): Promise<{
  cards: VhsShelfCard[];
  missing: boolean;
}> {
  const loaded = await generatedRows(admin);
  if (loaded.missing) return { cards: [], missing: true };
  const cards = loaded.rows.flatMap((row) => {
    const archived = archivedDailyVhs({
      day: String(row.madrid_day ?? '').slice(0, 10),
      source: String(row.source ?? ''),
      payload: row.payload,
      today,
    });
    return archived ? [archived.card] : [];
  });
  return { cards, missing: false };
}

export async function readDailyVhsTape(admin: SupabaseClient, day: string): Promise<{
  tape: VhsTape | null;
  missing: boolean;
}> {
  const result = await readRow(admin, day);
  if (result.missing) return { tape: null, missing: true };
  const stored = storedDailyVhs(day, result.row);
  return { tape: stored?.tape ?? null, missing: false };
}

export async function readArchivedDailyVhs(admin: SupabaseClient, today: string, day: string): Promise<{
  tape: VhsTape | null;
  card: VhsShelfCard | null;
  missing: boolean;
}> {
  const result = await admin
    .from('daily_vhs_tapes')
    .select('madrid_day, source, payload')
    .eq('madrid_day', day)
    .maybeSingle();
  if (result.error) return { tape: null, card: null, missing: bankUnavailable(result.error) };
  const archived = archivedDailyVhs({
    day,
    source: String((result.data as ArchiveRow | null)?.source ?? ''),
    payload: (result.data as ArchiveRow | null)?.payload,
    today,
  });
  return { tape: archived?.tape ?? null, card: archived?.card ?? null, missing: false };
}
