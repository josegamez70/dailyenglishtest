import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { todayMadrid, type ChallengeLevel } from '../dailyChallenge.ts';
import { DAILY_ADVENTURE_REHEARSAL_DAY } from '../dailyAdventure.ts';
import { pastDailyAdventures } from '../dailyArchive.ts';
import { dailyClipList, withPlacePhotos } from '../dailySituation.ts';
import { audioLockFresh, ensureDailySituation, type StoredDailySituation } from '../dailySituationStore.ts';
import { geminiKey } from '../dailyChallengeStore.ts';
import { startDailySituationJob } from './daily-situation-schedule.ts';
import { readEnvValue, runtimeEnv } from '../taskMail.ts';
import { bankUnavailable } from '../exerciseBank.ts';
import type { SituationLevel } from '../situations/types.ts';

type AttemptRow = {
  level: string;
  ending_id: string;
  percent: number;
  quiz_score: number;
  quiz_total: number;
  mission_achieved: boolean;
};

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  });
}

function bearer(req: Request): string | null {
  const match = (req.headers.get('authorization') ?? '').match(/^Bearer\s+(\S+)/i);
  return match?.[1] ?? null;
}

function levelOf(value: unknown): SituationLevel {
  return value === 'B2' || value === 'C1' ? value : 'B1';
}

function previewHost(req: Request): boolean {
  try {
    const host = new URL(req.url).host;
    return host.endsWith('.netlify.app') && host !== 'dailyenglishtest.netlify.app';
  } catch {
    return false;
  }
}

function scenarioForClient(situation: StoredDailySituation | null) {
  if (!situation?.scenario) return null;
  return { ...withPlacePhotos(situation.scenario, situation.placeId), clips: situation.clips };
}

async function readAttempt(admin: SupabaseClient, userId: string, day: string): Promise<{ attempt: AttemptRow | null; missing: boolean }> {
  const result = await admin
    .from('daily_situation_attempts')
    .select('level, ending_id, percent, quiz_score, quiz_total, mission_achieved')
    .eq('user_id', userId)
    .eq('madrid_day', day)
    .maybeSingle();
  if (result.error) return { attempt: null, missing: bankUnavailable(result.error) };
  return { attempt: (result.data ?? null) as AttemptRow | null, missing: false };
}

export default async (req: Request) => {
  if (req.method !== 'POST') return json(405, { ok: false });
  const token = bearer(req);
  if (!token) return json(401, { ok: false, signedIn: false, message: 'Sign in to play today\'s situation.' });
  const env = runtimeEnv();
  const url = readEnvValue(env, 'SUPABASE_URL') || readEnvValue(env, 'VITE_SUPABASE_URL');
  const key = readEnvValue(env, 'SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) return json(200, { ok: false, missing: true, message: 'Today\'s situation is not ready yet.' });
  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const userResult = await admin.auth.getUser(token);
  const userId = userResult.data.user?.id;
  if (userResult.error || !userId) return json(401, { ok: false, signedIn: false, message: 'Sign in to play today\'s situation.' });

  let body: {
    action?: string;
    day?: unknown;
    level?: unknown;
    endingId?: unknown;
    percent?: unknown;
    quizScore?: unknown;
    quizTotal?: unknown;
    missionAchieved?: unknown;
  } = {};
  try {
    body = await req.json() as typeof body;
  } catch {
    body = {};
  }
  const rehearsal = body.day === DAILY_ADVENTURE_REHEARSAL_DAY && previewHost(req);
  const day = rehearsal ? DAILY_ADVENTURE_REHEARSAL_DAY : todayMadrid();
  const level = levelOf(body.level);

  if (body.action === 'archive') {
    const today = todayMadrid();
    const result = await admin
      .from('daily_situations')
      .select('madrid_day, level, payload')
      .eq('source', 'generated')
      .lt('madrid_day', today)
      .order('madrid_day', { ascending: false })
      .limit(120);
    if (result.error) return json(200, { ok: false, signedIn: true, missing: bankUnavailable(result.error), archive: [] });
    const rows = Array.isArray(result.data) ? result.data as { madrid_day?: string; level?: string; payload?: unknown }[] : [];
    return json(200, { ok: true, signedIn: true, missing: false, archive: pastDailyAdventures(rows, today) });
  }

  if (body.action === 'rehearse') {
    if (!rehearsal) return json(200, { ok: false, message: 'Rehearsal is only available on a deploy preview.' });
    const audioJob = await startDailySituationJob(env, req.url, level, DAILY_ADVENTURE_REHEARSAL_DAY);
    return json(200, { ok: true, signedIn: true, missing: false, day, level, situation: null, adventure: null, rehearse: audioJob, finished: null });
  }

  if (body.action === 'complete') {
    const existing = await readAttempt(admin, userId, day);
    if (existing.missing) return json(200, { ok: false, missing: true });
    if (existing.attempt) {
      return json(200, {
        ok: true,
        missing: false,
        finished: {
          level: existing.attempt.level,
          endingId: existing.attempt.ending_id,
          percent: existing.attempt.percent,
          quizScore: existing.attempt.quiz_score,
          quizTotal: existing.attempt.quiz_total,
          missionAchieved: existing.attempt.mission_achieved,
        },
      });
    }
    const percent = Number(body.percent);
    const quizScore = Number(body.quizScore);
    const quizTotal = Number(body.quizTotal);
    const endingId = typeof body.endingId === 'string' ? body.endingId.trim() : '';
    if (!endingId || !Number.isInteger(percent) || percent < 0 || percent > 100) return json(200, { ok: false, message: 'The result could not be saved.' });
    if (!Number.isInteger(quizScore) || !Number.isInteger(quizTotal) || quizTotal < 1 || quizScore < 0 || quizScore > quizTotal) {
      return json(200, { ok: false, message: 'The result could not be saved.' });
    }
    const inserted = await admin.from('daily_situation_attempts').insert({
      user_id: userId,
      madrid_day: day,
      level,
      ending_id: endingId.slice(0, 40),
      percent,
      quiz_score: quizScore,
      quiz_total: quizTotal,
      mission_achieved: body.missionAchieved === true,
    });
    if (inserted.error && bankUnavailable(inserted.error)) return json(200, { ok: false, missing: true });
    if (inserted.error) {
      const again = await readAttempt(admin, userId, day);
      if (again.attempt) return json(200, { ok: true, missing: false });
      return json(200, { ok: false, message: 'The result could not be saved.' });
    }
    return json(200, { ok: true, missing: false });
  }

  const finished = await readAttempt(admin, userId, day);
  if (finished.missing) {
    return json(200, { ok: true, signedIn: true, missing: true, day, level, situation: null, finished: null });
  }
  const ensured = await ensureDailySituation({
    admin,
    day,
    level,
    apiKey: geminiKey(env),
    attempts: 2,
    deadline: Date.now() + 18000,
    readOnly: rehearsal,
  });
  if (ensured.missing) {
    return json(200, { ok: true, signedIn: true, missing: true, day, level, situation: null, finished: null });
  }
  const situation = ensured.situation;
  const needsAudio = Boolean(situation && dailyClipList(situation).some((clip) => !situation.clips[clip.key]));
  let audioJob: 'accepted' | 'skipped' | 'failed' | 'waiting' = 'waiting';
  if (situation && needsAudio && (ensured.created || !audioLockFresh(situation.audioStartedAt))) {
    // Accept the job only. The lock is written when recording actually starts.
    audioJob = await startDailySituationJob(env, req.url, level);
  }
  const done = finished.attempt;
  return json(200, {
    ok: true,
    signedIn: true,
    missing: false,
    day,
    level,
    situation: scenarioForClient(situation),
    adventure: situation?.adventure ?? null,
    clips: situation?.clips ?? {},
    format: situation?.format ?? 'linear',
    audioJob,
    finished: done ? {
      level: done.level as ChallengeLevel,
      endingId: done.ending_id,
      percent: done.percent,
      quizScore: done.quiz_score,
      quizTotal: done.quiz_total,
      missionAchieved: done.mission_achieved,
    } : null,
  });
};
