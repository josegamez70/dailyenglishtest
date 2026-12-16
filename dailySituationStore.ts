import type { SupabaseClient } from '@supabase/supabase-js';
import { bankUnavailable } from './exerciseBank.ts';
import { freshWindow } from './challengeFresh.ts';
import { generateLessonJson } from './api/generate.ts';
import {
  assignDailyPlaces,
  generateDailySituation,
  type DailyAttempt,
  type DailyFormat,
} from './dailySituation.ts';
import type { Adventure } from './situations/adventure.ts';
import type { SituationLevel, SituationScenario } from './situations/types.ts';

export type StoredDailySituation = {
  day: string;
  level: SituationLevel;
  source: 'generated' | 'skipped';
  format: DailyFormat;
  scenario: SituationScenario | null;
  adventure: Adventure | null;
  placeId: string;
  clips: Record<string, string>;
  audioStartedAt: string | null;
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
  const adventure = payload.adventure && typeof payload.adventure === 'object' ? payload.adventure as Adventure : null;
  const clips = payload.clips && typeof payload.clips === 'object' ? payload.clips as Record<string, string> : {};
  const format: DailyFormat = scenario && adventure ? 'both' : adventure ? 'adventure' : 'linear';
  return {
    day,
    level,
    source: row.source,
    format,
    scenario: row.source === 'generated' ? scenario : null,
    adventure: row.source === 'generated' ? adventure : null,
    placeId: typeof payload.placeId === 'string' ? payload.placeId : '',
    clips,
    audioStartedAt: typeof payload.audioStartedAt === 'string' ? payload.audioStartedAt : null,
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
  return Array.isArray(taken.data) && taken.data.length > 0 ? 'owner' : 'busy';
}

async function recentStored(admin: SupabaseClient, day: string, level: string): Promise<{ places: string[]; takenToday: string[]; missions: string[] }> {
  const days = new Set(freshWindow(day));
  const result = await admin.from('daily_situations').select('madrid_day, level, payload').order('madrid_day', { ascending: false }).limit(200);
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
    const adventure = payload.adventure && typeof payload.adventure === 'object' ? payload.adventure as { briefing?: unknown } : null;
    if (typeof adventure?.briefing === 'string') missions.push(adventure.briefing);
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

/** The three places for this day, fixed before any level starts generating. */
export async function loadDailyPlacePlan(admin: SupabaseClient, day: string): Promise<Record<SituationLevel, string> | null> {
  const levels = ['B1', 'B2', 'C1'] as const;
  const recentByLevel = { B1: [] as string[], B2: [] as string[], C1: [] as string[] };
  const saved: Partial<Record<SituationLevel, string>> = {};
  for (const level of levels) {
    const current = await readRow(admin, day, level);
    const stored = storedDailySituation(day, level, current.row);
    if (stored?.placeId) saved[level] = stored.placeId;
    const recent = await recentStored(admin, day, level);
    recentByLevel[level] = recent.places;
  }
  return assignDailyPlaces(day, recentByLevel, saved);
}

/** One shared visit for the day and level. A pending row keeps a second request from generating too. */
export async function ensureDailySituation(input: {
  admin: SupabaseClient;
  day: string;
  level: SituationLevel;
  apiKey: string;
  attempts?: number;
  deadline: number;
  placeId?: string;
  /** A rehearsal day is read back, not generated on the page request. */
  readOnly?: boolean;
}): Promise<{ situation: StoredDailySituation | null; missing: boolean; created: boolean; attempts: DailyAttempt[] }> {
  const current = await readRow(input.admin, input.day, input.level);
  if (input.readOnly) return { situation: storedDailySituation(input.day, input.level, current.row), missing: current.missing, created: false, attempts: [] };
  if (current.missing) return { situation: null, missing: true, created: false, attempts: [] };
  const saved = storedDailySituation(input.day, input.level, current.row);
  if (saved) return { situation: saved, missing: false, created: false, attempts: [] };
  if (!input.apiKey) return { situation: null, missing: false, created: false, attempts: [] };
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
    placeId: input.placeId,
    complete: (prompt) => generateLessonJson(input.apiKey, prompt, input.deadline),
  });
  if (!generated.ok) {
    await save(input.admin, input.day, input.level, 'skipped', { problems: generated.problems, attempts: generated.attempts });
    return {
      situation: { day: input.day, level: input.level, source: 'skipped', format: 'linear', scenario: null, adventure: null, placeId: '', clips: {}, audioStartedAt: null },
      missing: false,
      created: true,
      attempts: generated.attempts,
    };
  }
  const adventure = generated.adventure;
  const scenario = generated.scenario;
  const payload = {
    format: generated.format,
    version: 1,
    placeId: generated.placeId,
    ...(scenario ? { scenario } : {}),
    ...(adventure ? { adventure } : {}),
    ...(generated.guidedFrom ? { guidedFrom: generated.guidedFrom } : {}),
    ...(generated.guidedProblems.length ? { guidedProblems: generated.guidedProblems } : {}),
    ...(generated.adventureProblems.length ? { adventureProblems: generated.adventureProblems } : {}),
    clips: {},
    audioStartedAt: null,
  };
  await save(input.admin, input.day, input.level, 'generated', payload);
  return {
    situation: {
      day: input.day,
      level: input.level,
      source: 'generated',
      format: generated.format,
      scenario,
      adventure,
      placeId: generated.placeId,
      clips: {},
      audioStartedAt: null,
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
