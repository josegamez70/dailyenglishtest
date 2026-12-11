import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { todayMadrid, type ChallengeLevel } from '../dailyChallenge.ts';
import { audioLockFresh, ensureDailySituation, markAudioStarted, type StoredDailySituation } from '../dailySituationStore.ts';
import { dailyChallengeJobOk, geminiKey } from '../dailyChallengeStore.ts';
import { readEnvValue, runtimeEnv, type EnvMap } from '../taskMail.ts';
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

function scenarioForClient(situation: StoredDailySituation | null) {
  if (!situation?.scenario) return null;
  return { ...situation.scenario, clips: situation.clips };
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

async function wakeAudio(env: EnvMap): Promise<void> {
  const secret = readEnvValue(env, 'EXERCISE_BANK_JOB_SECRET') || readEnvValue(env, 'TASKS_JOB_SECRET');
  const base = (readEnvValue(env, 'URL') || readEnvValue(env, 'DEPLOY_URL')).replace(/\/+$/, '');
  if (!secret || !base || !dailyChallengeJobOk(secret, env)) return;
  try {
    await fetch(`${base}/.netlify/functions/daily-situation-generate-background`, {
      method: 'POST',
      headers: { 'x-daily-situation-secret': secret, 'content-type': 'application/json' },
      body: '{}',
      signal: AbortSignal.timeout(8000),
    });
  } catch (error) {
    console.error('daily situation audio wake failed', error instanceof Error ? error.message : 'error');
  }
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
  const day = todayMadrid();
  const level = levelOf(body.level);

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
  });
  if (ensured.missing) {
    return json(200, { ok: true, signedIn: true, missing: true, day, level, situation: null, finished: null });
  }
  const situation = ensured.situation;
  const needsAudio = Boolean(situation?.scenario) && Object.keys(situation?.clips ?? {}).length === 0;
  if (situation && needsAudio && (ensured.created || !audioLockFresh(situation.audioStartedAt))) {
    await markAudioStarted(admin, situation);
    await wakeAudio(env);
  }
  const done = finished.attempt;
  return json(200, {
    ok: true,
    signedIn: true,
    missing: false,
    day,
    level,
    situation: scenarioForClient(situation),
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
