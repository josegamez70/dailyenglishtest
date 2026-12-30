import type { SupabaseClient } from '@supabase/supabase-js';
import { bankUnavailable } from './exerciseBank.ts';
import { freshWindow } from './challengeFresh.ts';
import { generateLessonJson } from './api/generate.ts';
import {
  archivedDailyExample,
  dailySituationEnsureAction,
  generateDailySituation,
  sortArchivedDailyExamples,
  type ArchivedDailyExample,
  type DailyAttempt,
} from './dailySituation.ts';
import type { SituationLevel, SituationScenario } from './situations/types.ts';

export type StoredDailySituation = {
  day: string;
  level: SituationLevel;
  source: 'generated' | 'skipped';
  scenario: SituationScenario | null;
  placeId: string;
  clips: Record<string, string>;
  audioStartedAt: string | null;
  retryAt: string;
};

type Row = {
  source: string;
  payload: unknown;
  created_at: string;
};

const PENDING_MS = 45_000;
const AUDIO_LOCK_MS = 15 * 60_000;

function payloadOf(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? value as Record<string, unknown> : {};
}

export function storedDailySituation(day: string, level: SituationLevel, row: Row | null): StoredDailySituation | null {
  if (!row || (row.source !== 'generated' && row.source !== 'skipped')) return null;
  const payload = payloadOf(row.payload);
  const scenario = payload.scenario && typeof payload.scenario === 'object' ? payload.scenario as SituationScenario : null;
  const clips = payload.clips && typeof payload.clips === 'object' ? payload.clips as Record<string, string> : {};
  return {
    day,
    level,
    source: row.source,
    scenario: row.source === 'generated' ? scenario : null,
    placeId: typeof payload.placeId === 'string' ? payload.placeId : '',
    clips,
    audioStartedAt: typeof payload.audioStartedAt === 'string' ? payload.audioStartedAt : null,
    retryAt: typeof payload.retryAt === 'string' ? payload.retryAt : row.created_at,
  };
}

async function readRow(admin: SupabaseClient, day: string, level: string): Promise<{ row: Row | null; missing: boolean }> {
  const result = await admin
    .from('daily_situations')
    .select('source, payload, created_at')
    .eq('madrid_day', day)
    .eq('level', level)
    .maybeSingle();
  if (result.error) return { row: null, missing: bankUnavailable(result.error) };
  return { row: (result.data ?? null) as Row | null, missing: false };
}

async function claim(admin: SupabaseClient, day: string, level: string): Promise<'owner' | 'busy' | 'missing'> {
  const inserted = await admin.from('daily_situations').insert({
    madrid_day: day,
    level,
    source: 'pending',
    payload: {},
  }).select('madrid_day');
  if (!inserted.error) return 'owner';
  if (bankUnavailable(inserted.error)) return 'missing';
  const stale = new Date(Date.now() - PENDING_MS).toISOString();
  const taken = await admin
    .from('daily_situations')
    .update({ created_at: new Date().toISOString() })
    .eq('madrid_day', day)
    .eq('level', level)
    .eq('source', 'pending')
    .lt('created_at', stale)
    .select('madrid_day');
  if (taken.error) return bankUnavailable(taken.error) ? 'missing' : 'busy';
  if (Array.isArray(taken.data) && taken.data.length > 0) return 'owner';
  const retried = await admin
    .from('daily_situations')
    .update({ source: 'pending', payload: {}, created_at: new Date().toISOString() })
    .eq('madrid_day', day)
    .eq('level', level)
    .eq('source', 'skipped')
    .select('madrid_day');
  if (retried.error) return bankUnavailable(retried.error) ? 'missing' : 'busy';
  return Array.isArray(retried.data) && retried.data.length > 0 ? 'owner' : 'busy';
}

async function recentStored(admin: SupabaseClient, day: string, level: string): Promise<{ places: string[]; takenToday: string[]; missions: string[] }> {
  const days = new Set(freshWindow(day));
  const result = await admin.from('daily_situations').select('madrid_day, level, payload').limit(200);
  if (result.error || !Array.isArray(result.data)) return { places: [], takenToday: [], missions: [] };
  const places: string[] = [];
  const takenToday: string[] = [];
  const missions: string[] = [];
  for (const item of result.data) {
    const row = item as { madrid_day?: string; level?: string; payload?: unknown };
    const dayKey = String(row.madrid_day ?? '').slice(0, 10);
    const payload = payloadOf(row.payload);
    const placeId = typeof payload.placeId === 'string' ? payload.placeId : '';
    if (!placeId) continue;
    if (dayKey === day && row.level !== level) takenToday.push(placeId);
    if (!days.has(dayKey) || row.level !== level) continue;
    places.push(placeId);
    const scenario = payload.scenario && typeof payload.scenario === 'object' ? payload.scenario as { mission?: unknown } : null;
    if (typeof scenario?.mission === 'string') missions.push(scenario.mission);
  }
  return { places, takenToday, missions };
}

async function save(admin: SupabaseClient, day: string, level: string, source: 'generated' | 'skipped', payload: Record<string, unknown>): Promise<void> {
  await admin
    .from('daily_situations')
    .update({ source, payload })
    .eq('madrid_day', day)
    .eq('level', level);
}

/** One shared visit for the day and level. A pending row keeps a second request from generating too. */
export async function ensureDailySituation(input: {
  admin: SupabaseClient;
  day: string;
  level: SituationLevel;
  apiKey: string;
  attempts?: number;
  deadline: number;
  retrySkipped?: boolean;
}): Promise<{ situation: StoredDailySituation | null; missing: boolean; created: boolean; attempts: DailyAttempt[] }> {
  const current = await readRow(input.admin, input.day, input.level);
  if (current.missing) return { situation: null, missing: true, created: false, attempts: [] };
  const saved = storedDailySituation(input.day, input.level, current.row);
  const action = dailySituationEnsureAction({
    source: saved?.source ?? current.row?.source ?? null,
    retryAt: saved?.retryAt,
    retrySkipped: input.retrySkipped,
  });
  if (action === 'keep' && saved) return { situation: saved, missing: false, created: false, attempts: [] };
  if (!input.apiKey) return { situation: saved, missing: false, created: false, attempts: [] };
  const owner = await claim(input.admin, input.day, input.level);
  if (owner === 'missing') return { situation: null, missing: true, created: false, attempts: [] };
  if (owner === 'busy') {
    const again = await readRow(input.admin, input.day, input.level);
    return { situation: storedDailySituation(input.day, input.level, again.row), missing: again.missing, created: false, attempts: [] };
  }
  const recent = await recentStored(input.admin, input.day, input.level);
  const generated = await generateDailySituation({
    level: input.level,
    day: input.day,
    recentPlaces: recent.places,
    takenToday: recent.takenToday,
    avoidMissions: recent.missions,
    attempts: input.attempts,
    complete: (prompt) => generateLessonJson(input.apiKey, prompt, input.deadline),
  });
  if (!generated.ok) {
    const retryAt = new Date().toISOString();
    await save(input.admin, input.day, input.level, 'skipped', { problems: generated.problems, attempts: generated.attempts, retryAt });
    return {
      situation: { day: input.day, level: input.level, source: 'skipped', scenario: null, placeId: '', clips: {}, audioStartedAt: null, retryAt },
      missing: false,
      created: true,
      attempts: generated.attempts,
    };
  }
  const payload = {
    placeId: generated.placeId,
    scenario: generated.scenario,
    clips: {},
    audioStartedAt: null,
  };
  await save(input.admin, input.day, input.level, 'generated', payload);
  return {
    situation: {
      day: input.day,
      level: input.level,
      source: 'generated',
      scenario: generated.scenario,
      placeId: generated.placeId,
      clips: {},
      audioStartedAt: null,
      retryAt: '',
    },
    missing: false,
    created: true,
    attempts: generated.attempts,
  };
}

export function audioLockFresh(startedAt: string | null, now = Date.now()): boolean {
  if (!startedAt) return false;
  const at = Date.parse(startedAt);
  return Number.isFinite(at) && now - at < AUDIO_LOCK_MS;
}

export async function markAudioStarted(admin: SupabaseClient, situation: StoredDailySituation): Promise<void> {
  const current = await readRow(admin, situation.day, situation.level);
  const payload = payloadOf(current.row?.payload);
  await save(admin, situation.day, situation.level, 'generated', {
    ...payload,
    audioStartedAt: new Date().toISOString(),
  });
}

/** A run that saved no clips must not block the next attempt. */
export async function clearAudioStarted(admin: SupabaseClient, situation: StoredDailySituation): Promise<void> {
  const current = await readRow(admin, situation.day, situation.level);
  const payload = payloadOf(current.row?.payload);
  await save(admin, situation.day, situation.level, 'generated', {
    ...payload,
    audioStartedAt: null,
  });
}

export async function saveSituationClip(admin: SupabaseClient, situation: StoredDailySituation, key: string, url: string): Promise<void> {
  const current = await readRow(admin, situation.day, situation.level);
  const payload = payloadOf(current.row?.payload);
  const clips = payload.clips && typeof payload.clips === 'object' ? { ...(payload.clips as Record<string, string>) } : {};
  clips[key] = url;
  situation.clips[key] = url;
  await save(admin, situation.day, situation.level, 'generated', { ...payload, clips });
}

type ArchiveRow = {
  madrid_day?: string;
  level?: string;
  source?: string;
  payload?: unknown;
};

async function generatedRows(admin: SupabaseClient): Promise<{ rows: ArchiveRow[]; missing: boolean }> {
  const rows: ArchiveRow[] = [];
  const page = 500;
  for (let from = 0; from < 5000; from += page) {
    const result = await admin
      .from('daily_situations')
      .select('madrid_day, level, source, payload')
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

function archiveFromRow(row: ArchiveRow, today: string) {
  const day = String(row.madrid_day ?? '').slice(0, 10);
  return archivedDailyExample({
    day,
    level: String(row.level ?? ''),
    source: String(row.source ?? ''),
    payload: row.payload,
    today,
  });
}

/** Past generated visits only. Skipped, pending, and today's rows stay out. */
export async function listArchivedDailySituations(admin: SupabaseClient, today: string): Promise<{
  examples: ArchivedDailyExample[];
  missing: boolean;
}> {
  const loaded = await generatedRows(admin);
  if (loaded.missing) return { examples: [], missing: true };
  const examples = loaded.rows.flatMap((row) => {
    const archived = archiveFromRow(row, today);
    if (!archived) return [];
    return [{
      id: archived.id,
      day: archived.day,
      level: archived.level,
      title: archived.title,
      mission: archived.mission,
      placeId: archived.placeId,
      image: archived.image,
      imageAlt: archived.imageAlt,
      label: archived.label,
      dateLabel: archived.dateLabel,
    }];
  });
  return { examples: sortArchivedDailyExamples(examples), missing: false };
}

export async function readArchivedDailySituation(admin: SupabaseClient, today: string, day: string, level: SituationLevel): Promise<{
  example: (ArchivedDailyExample & { scenario: SituationScenario; clips: Record<string, string> }) | null;
  missing: boolean;
}> {
  const result = await admin
    .from('daily_situations')
    .select('madrid_day, level, source, payload')
    .eq('madrid_day', day)
    .eq('level', level)
    .maybeSingle();
  if (result.error) return { example: null, missing: bankUnavailable(result.error) };
  const archived = archiveFromRow((result.data ?? {}) as ArchiveRow, today);
  return { example: archived, missing: false };
}
