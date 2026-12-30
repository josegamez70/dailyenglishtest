import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { todayMadrid, type ChallengeLevel } from '../dailyChallenge.ts';
import { BAKED_DAILY_SITUATION_CONTEXT } from '../dailySituationDeployContext.ts';
import { dailySituationDeployContext, dailySituationMayWrite, isMadridDay, logDailySituationWriteBlocked, withPlacePhotos } from '../dailySituation.ts';
import { audioLockFresh, ensureDailySituation, listArchivedDailySituations, readArchivedDailySituation, readDailySituation, type StoredDailySituation } from '../dailySituationStore.ts';
import { situationClips } from '../dailySituation.ts';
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

async function archiveResponse(admin: SupabaseClient, today: string, body: { action?: string; day?: unknown; level?: unknown }) {
  if (body.action === 'archive-load') {
    const day = typeof body.day === 'string' ? body.day.slice(0, 10) : '';
    const level = levelOf(body.level);
    if (!isMadridDay(day)) return json(200, { ok: false, missing: false, example: null, message: 'That example is not available.' });
    const loaded = await readArchivedDailySituation(admin, today, day, level);
    if (loaded.missing) return json(200, { ok: false, missing: true, example: null });
    if (!loaded.example) return json(200, { ok: false, missing: false, example: null, message: 'That example is not available.' });
    return json(200, {
      ok: true,
      missing: false,
      example: {
        id: loaded.example.id,
        day: loaded.example.day,
        level: loaded.example.level,
        title: loaded.example.title,
        mission: loaded.example.mission,
        placeId: loaded.example.placeId,
        image: loaded.example.image,
        imageAlt: loaded.example.imageAlt,
        label: loaded.example.label,
        dateLabel: loaded.example.dateLabel,
        situation: loaded.example.scenario,
      },
    });
  }
  const listed = await listArchivedDailySituations(admin, today);
  if (listed.missing) return json(200, { ok: false, missing: true, day: today, examples: [] });
  return json(200, { ok: true, missing: false, day: today, examples: listed.examples, count: listed.examples.length });
}

type DailySituationHandlerContext = {
  deploy?: { context?: string };
};

export default async (req: Request, context: DailySituationHandlerContext = {}) => {
  if (req.method !== 'POST' && req.method !== 'GET') return json(405, { ok: false });
  const env = runtimeEnv();
  const deployContext = dailySituationDeployContext({
    handlerContext: context.deploy?.context,
    bakedContext: BAKED_DAILY_SITUATION_CONTEXT,
  });
  const url = readEnvValue(env, 'SUPABASE_URL') || readEnvValue(env, 'VITE_SUPABASE_URL');
  const key = readEnvValue(env, 'SUPABASE_SERVICE_ROLE_KEY');
  const today = todayMadrid();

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
  if (req.method === 'GET') {
    const params = new URL(req.url).searchParams;
    body = {
      action: params.get('action') || 'archive',
      day: params.get('day') || undefined,
      level: params.get('level') || undefined,
    };
  } else {
    try {
      body = await req.json() as typeof body;
    } catch {
      body = {};
    }
  }

  if (body.action === 'archive' || body.action === 'archive-load' || req.method === 'GET') {
    if (!url || !key) return json(200, { ok: false, missing: true, day: today, examples: [], example: null });
    const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    return archiveResponse(admin, today, body);
  }

  if (req.method !== 'POST') return json(405, { ok: false });
  const token = bearer(req);
  if (!token) return json(401, { ok: false, signedIn: false, message: 'Sign in to play today\'s situation.' });
  if (!url || !key) return json(200, { ok: false, missing: true, message: 'Today\'s situation is not ready yet.' });
  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const userResult = await admin.auth.getUser(token);
  const userId = userResult.data.user?.id;
  if (userResult.error || !userId) return json(401, { ok: false, signedIn: false, message: 'Sign in to play today\'s situation.' });

  const day = today;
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
  const mayWrite = dailySituationMayWrite({ deployContext, URL: readEnvValue(env, 'URL') }, req.url);
  if (!mayWrite) logDailySituationWriteBlocked({ deployContext, requestUrl: req.url, source: 'page' });
  const ensured = mayWrite
    ? await ensureDailySituation({
      admin,
      day,
      level,
      apiKey: geminiKey(env),
      attempts: 2,
      deadline: Date.now() + 18000,
    })
    : { ...(await readDailySituation(admin, day, level)), created: false, attempts: [] };
  if (ensured.missing) {
    return json(200, { ok: true, signedIn: true, missing: true, day, level, situation: null, finished: null });
  }
  const situation = ensured.situation;
  const scenario = situation?.scenario;
  const needsAudio = Boolean(situation && scenario && situationClips(scenario).some((clip) => !situation.clips[clip.key]));
  let audioJob: 'accepted' | 'skipped' | 'failed' | 'waiting' = 'waiting';
  if (mayWrite && situation && needsAudio && (ensured.created || !audioLockFresh(situation.audioStartedAt))) {
    // Accept the job only. The lock is written when recording actually starts.
    audioJob = await startDailySituationJob(env, req.url, level, deployContext);
  }
  const done = finished.attempt;
  return json(200, {
    ok: true,
    signedIn: true,
    missing: false,
    day,
    level,
    situation: scenarioForClient(situation),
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
