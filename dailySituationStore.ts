import type { SupabaseClient } from '@supabase/supabase-js';
import { bankUnavailable } from './exerciseBank.ts';
import { freshWindow } from './challengeFresh.ts';
import { generateLessonJson } from './api/generate.ts';
import {
  archivedDailyExample,
  DAILY_SITUATION_ATTEMPT_CAP,
  DAILY_SITUATION_AUDIO_LOCK_MS,
  DAILY_SITUATION_PENDING_MS,
  dailySituationAudioLockFresh,
  dailySituationAttemptCount,
  dailySituationAttemptsLeft,
  dailySituationEnsureAction,
  dailySituationKeptProblems,
  dailySituationRetryDue,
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
  audioRunId: string | null;
  retryAt: string;
  attemptCount: number;
  problems: string[];
};

type Row = {
  source: string;
  payload: unknown;
  created_at: string;
};

const PENDING_MS = DAILY_SITUATION_PENDING_MS;
const AUDIO_LOCK_MS = DAILY_SITUATION_AUDIO_LOCK_MS;

function newRunId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function problemsOf(payload: Record<string, unknown>): string[] {
  return Array.isArray(payload.problems)
    ? dailySituationKeptProblems(payload.problems.filter((item): item is string => typeof item === 'string'))
    : [];
}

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
    audioRunId: typeof payload.audioRunId === 'string' ? payload.audioRunId : null,
    retryAt: typeof payload.retryAt === 'string' ? payload.retryAt : row.created_at,
    attemptCount: dailySituationAttemptCount(payload.attemptCount),
    problems: problemsOf(payload),
  };
}

export async function readDailySituation(admin: SupabaseClient, day: string, level: SituationLevel): Promise<{
  situation: StoredDailySituation | null;
  missing: boolean;
}> {
  const current = await readRow(admin, day, level);
  if (current.missing) return { situation: null, missing: true };
  return { situation: storedDailySituation(day, level, current.row), missing: false };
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

type ClaimResult = {
  status: 'owner' | 'busy' | 'missing';
  runId: string;
  priorProblems: string[];
  attemptCount: number;
};

async function claim(admin: SupabaseClient, day: string, level: string): Promise<ClaimResult> {
  const runId = newRunId();
  const inserted = await admin.from('daily_situations').insert({
    madrid_day: day,
    level,
    source: 'pending',
    payload: { runId, attemptCount: 0 },
  }).select('madrid_day');
  if (!inserted.error) return { status: 'owner', runId, priorProblems: [], attemptCount: 0 };
  if (bankUnavailable(inserted.error)) return { status: 'missing', runId: '', priorProblems: [], attemptCount: 0 };
  const current = await readRow(admin, day, level);
  if (current.missing) return { status: 'missing', runId: '', priorProblems: [], attemptCount: 0 };
  const payload = payloadOf(current.row?.payload);
  const priorProblems = problemsOf(payload);
  const attemptCount = dailySituationAttemptCount(payload.attemptCount);
  const stale = new Date(Date.now() - PENDING_MS).toISOString();
  if (current.row?.source === 'pending') {
    const taken = await admin
      .from('daily_situations')
      .update({
        created_at: new Date().toISOString(),
        payload: { ...payload, runId, attemptCount, problems: priorProblems },
      })
      .eq('madrid_day', day)
      .eq('level', level)
      .eq('source', 'pending')
      .lt('created_at', stale)
      .select('madrid_day');
    if (taken.error) return { status: bankUnavailable(taken.error) ? 'missing' : 'busy', runId: '', priorProblems: [], attemptCount };
    if (Array.isArray(taken.data) && taken.data.length > 0) {
      return { status: 'owner', runId, priorProblems, attemptCount };
    }
    return { status: 'busy', runId: '', priorProblems: [], attemptCount };
  }
  if (current.row?.source === 'skipped') {
    const retryAt = typeof payload.retryAt === 'string' ? payload.retryAt : current.row.created_at;
    if (!dailySituationRetryDue(retryAt) || dailySituationAttemptsLeft(attemptCount) < 1) {
      return { status: 'busy', runId: '', priorProblems, attemptCount };
    }
    const retried = await admin
      .from('daily_situations')
      .update({
        source: 'pending',
        created_at: new Date().toISOString(),
        payload: { runId, attemptCount, problems: priorProblems, retryAt },
      })
      .eq('madrid_day', day)
      .eq('level', level)
      .eq('source', 'skipped')
      .select('madrid_day');
    if (retried.error) return { status: bankUnavailable(retried.error) ? 'missing' : 'busy', runId: '', priorProblems: [], attemptCount };
    if (Array.isArray(retried.data) && retried.data.length > 0) {
      return { status: 'owner', runId, priorProblems, attemptCount };
    }
  }
  return { status: 'busy', runId: '', priorProblems: [], attemptCount };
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

async function saveOwned(
  admin: SupabaseClient,
  day: string,
  level: string,
  runId: string,
  source: 'generated' | 'skipped',
  payload: Record<string, unknown>,
): Promise<boolean> {
  const saved = await admin
    .from('daily_situations')
    .update({ source, payload })
    .eq('madrid_day', day)
    .eq('level', level)
    .eq('source', 'pending')
    .filter('payload->>runId', 'eq', runId)
    .select('madrid_day');
  return !saved.error && Array.isArray(saved.data) && saved.data.length > 0;
}

async function saveGenerated(admin: SupabaseClient, day: string, level: string, payload: Record<string, unknown>): Promise<void> {
  await admin
    .from('daily_situations')
    .update({ source: 'generated', payload })
    .eq('madrid_day', day)
    .eq('level', level)
    .eq('source', 'generated');
}

/** One shared visit for the day and level. A pending row keeps a second request from generating too. */
export async function ensureDailySituation(input: {
  admin: SupabaseClient;
  day: string;
  level: SituationLevel;
  apiKey: string;
  attempts?: number;
  deadline: number;
}): Promise<{ situation: StoredDailySituation | null; missing: boolean; created: boolean; attempts: DailyAttempt[] }> {
  const current = await readRow(input.admin, input.day, input.level);
  if (current.missing) return { situation: null, missing: true, created: false, attempts: [] };
  const saved = storedDailySituation(input.day, input.level, current.row);
  const action = dailySituationEnsureAction({
    source: saved?.source ?? current.row?.source ?? null,
    retryAt: saved?.retryAt,
    attemptCount: saved?.attemptCount ?? dailySituationAttemptCount(payloadOf(current.row?.payload).attemptCount),
  });
  if (action === 'keep' && saved) return { situation: saved, missing: false, created: false, attempts: [] };
  if (!input.apiKey) return { situation: saved, missing: false, created: false, attempts: [] };
  const claimed = await claim(input.admin, input.day, input.level);
  if (claimed.status === 'missing') return { situation: null, missing: true, created: false, attempts: [] };
  if (claimed.status === 'busy') {
    const again = await readRow(input.admin, input.day, input.level);
    return { situation: storedDailySituation(input.day, input.level, again.row), missing: again.missing, created: false, attempts: [] };
  }
  const recent = await recentStored(input.admin, input.day, input.level);
  const attempts = dailySituationAttemptsLeft(claimed.attemptCount, input.attempts);
  const generated = attempts > 0
    ? await generateDailySituation({
      level: input.level,
      day: input.day,
      recentPlaces: recent.places,
      takenToday: recent.takenToday,
      avoidMissions: recent.missions,
      attempts,
      priorProblems: claimed.priorProblems,
      complete: (prompt) => generateLessonJson(input.apiKey, prompt, input.deadline),
    })
    : { ok: false as const, problems: claimed.priorProblems, attempts: [] };
  const attemptCount = Math.min(DAILY_SITUATION_ATTEMPT_CAP, claimed.attemptCount + generated.attempts.length);
  if (!generated.ok) {
    const retryAt = new Date().toISOString();
    const wrote = await saveOwned(input.admin, input.day, input.level, claimed.runId, 'skipped', {
      problems: generated.problems,
      attempts: generated.attempts,
      attemptCount,
      retryAt,
    });
    if (!wrote) {
      const again = await readRow(input.admin, input.day, input.level);
      return { situation: storedDailySituation(input.day, input.level, again.row), missing: again.missing, created: false, attempts: generated.attempts };
    }
    return {
      situation: {
        day: input.day,
        level: input.level,
        source: 'skipped',
        scenario: null,
        placeId: '',
        clips: {},
        audioStartedAt: null,
        audioRunId: null,
        retryAt,
        attemptCount,
        problems: generated.problems,
      },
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
    attemptCount,
  };
  const wrote = await saveOwned(input.admin, input.day, input.level, claimed.runId, 'generated', payload);
  if (!wrote) {
    const again = await readRow(input.admin, input.day, input.level);
    return { situation: storedDailySituation(input.day, input.level, again.row), missing: again.missing, created: false, attempts: generated.attempts };
  }
  return {
    situation: {
      day: input.day,
      level: input.level,
      source: 'generated',
      scenario: generated.scenario,
      placeId: generated.placeId,
      clips: {},
      audioStartedAt: null,
      audioRunId: null,
      retryAt: '',
      attemptCount,
      problems: [],
    },
    missing: false,
    created: true,
    attempts: generated.attempts,
  };
}

export function audioLockFresh(startedAt: string | null, now = Date.now()): boolean {
  return dailySituationAudioLockFresh(startedAt, now);
}

export function audioLockExpiredBefore(now = Date.now()): string {
  return new Date(now - AUDIO_LOCK_MS).toISOString();
}

/** One conditional update: only the run that gets the row holds the lock. */
export async function claimAudioLock(admin: SupabaseClient, situation: StoredDailySituation, now = Date.now()): Promise<boolean> {
  const current = await readRow(admin, situation.day, situation.level);
  if (current.row?.source !== 'generated') return false;
  const payload = payloadOf(current.row.payload);
  const audioRunId = newRunId();
  const audioStartedAt = new Date(now).toISOString();
  const claimed = await admin
    .from('daily_situations')
    .update({
      payload: {
        ...payload,
        audioStartedAt,
        audioRunId,
      },
    })
    .eq('madrid_day', situation.day)
    .eq('level', situation.level)
    .eq('source', 'generated')
    .or(`payload->>audioStartedAt.is.null,payload->>audioStartedAt.lt.${audioLockExpiredBefore(now)}`)
    .select('madrid_day');
  if (claimed.error || !Array.isArray(claimed.data) || claimed.data.length === 0) return false;
  situation.audioStartedAt = audioStartedAt;
  situation.audioRunId = audioRunId;
  return true;
}

export async function markAudioStarted(admin: SupabaseClient, situation: StoredDailySituation): Promise<boolean> {
  return claimAudioLock(admin, situation);
}

/** A run that saved no clips must not block the next attempt. */
export async function clearAudioStarted(admin: SupabaseClient, situation: StoredDailySituation): Promise<void> {
  if (!situation.audioRunId) return;
  const current = await readRow(admin, situation.day, situation.level);
  const payload = payloadOf(current.row?.payload);
  if (payload.audioRunId !== situation.audioRunId) return;
  await admin
    .from('daily_situations')
    .update({
      payload: {
        ...payload,
        audioStartedAt: null,
        audioRunId: null,
      },
    })
    .eq('madrid_day', situation.day)
    .eq('level', situation.level)
    .eq('source', 'generated')
    .filter('payload->>audioRunId', 'eq', situation.audioRunId);
}

export async function saveSituationClip(admin: SupabaseClient, situation: StoredDailySituation, key: string, url: string): Promise<void> {
  if (!situation.audioRunId) return;
  const current = await readRow(admin, situation.day, situation.level);
  if (current.row?.source !== 'generated') return;
  const payload = payloadOf(current.row.payload);
  if (payload.audioRunId !== situation.audioRunId) return;
  const clips = payload.clips && typeof payload.clips === 'object' ? { ...(payload.clips as Record<string, string>) } : {};
  clips[key] = url;
  situation.clips[key] = url;
  await admin
    .from('daily_situations')
    .update({ payload: { ...payload, clips } })
    .eq('madrid_day', situation.day)
    .eq('level', situation.level)
    .eq('source', 'generated')
    .filter('payload->>audioRunId', 'eq', situation.audioRunId);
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
