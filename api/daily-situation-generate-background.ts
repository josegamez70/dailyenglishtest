import { createClient } from '@supabase/supabase-js';
import { todayMadrid } from '../dailyChallenge.ts';
import { recordDailySituationAudio } from '../dailySituationAudio.ts';
import { BAKED_DAILY_SITUATION_CONTEXT } from '../dailySituationDeployContext.ts';
import {
  DAILY_SITUATION_AUDIO_CHUNK,
  DAILY_SITUATION_GENERATE_DEADLINE_MS,
  dailySituationDeployContext,
  dailySituationMayWrite,
  logDailySituationWriteBlocked,
  situationClips,
} from '../dailySituation.ts';
import { claimAudioLock, clearAudioStarted, ensureDailySituation, type StoredDailySituation } from '../dailySituationStore.ts';
import { dailyChallengeJobOk, geminiKey } from '../dailyChallengeStore.ts';
import { readEnvValue, runtimeEnv } from '../taskMail.ts';
import type { SituationLevel } from '../situations/types.ts';
import { startDailySituationJob } from './daily-situation-schedule.ts';

type DailySituationHandlerContext = {
  deploy?: { context?: string };
};

function audioMissing(situation: StoredDailySituation): boolean {
  if (!situation.scenario) return false;
  return situationClips(situation.scenario).some((clip) => !situation.clips[clip.key]);
}

function requestHostUrl(req: Request): string {
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host') || '';
  return host ? `https://${host}` : '';
}

/**
 * Saves today's three scripts, then records one visit.
 * Any clips still missing start another background run. The learner is not on this call.
 */
export default async (req: Request, context: DailySituationHandlerContext = {}) => {
  const env = runtimeEnv();
  if (!dailyChallengeJobOk(req.headers.get('x-daily-situation-secret') ?? '', env)) {
    return new Response('unauthorized', { status: 401 });
  }
  const deployContext = dailySituationDeployContext({
    handlerContext: context.deploy?.context,
    bakedContext: BAKED_DAILY_SITUATION_CONTEXT,
  });
  const requestUrl = requestHostUrl(req);
  if (!dailySituationMayWrite({ deployContext, URL: readEnvValue(env, 'URL') }, requestUrl)) {
    logDailySituationWriteBlocked({ deployContext, requestUrl, source: 'background' });
    return new Response('', { status: 202 });
  }
  const apiKey = geminiKey(env);
  const url = readEnvValue(env, 'SUPABASE_URL') || readEnvValue(env, 'VITE_SUPABASE_URL');
  const key = readEnvValue(env, 'SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) return new Response(JSON.stringify({ ok: false, problems: ['no database'] }), { status: 200 });
  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const day = todayMadrid();
  let requested: SituationLevel = 'B1';
  try {
    const parsed = await req.json() as { level?: string };
    if (parsed.level === 'B2' || parsed.level === 'C1') requested = parsed.level;
  } catch {
    requested = 'B1';
  }
  const levels: SituationLevel[] = [requested, ...(['B1', 'B2', 'C1'] as SituationLevel[]).filter((item) => item !== requested)];
  const ready: StoredDailySituation[] = [];
  for (const level of levels) {
    const ensured = await ensureDailySituation({
      admin,
      day,
      level,
      apiKey,
      attempts: 3,
      deadline: Date.now() + DAILY_SITUATION_GENERATE_DEADLINE_MS,
    });
    console.log(JSON.stringify({
      dailySituation: 'background',
      day,
      level,
      source: ensured.situation?.source ?? '',
      title: ensured.situation?.scenario?.title ?? '',
      missing: ensured.missing,
    }));
    if (ensured.situation) ready.push(ensured.situation);
  }
  let recorded = 0;
  let more = false;
  let attempted = false;
  for (const situation of ready) {
    if (!audioMissing(situation)) continue;
    if (attempted) {
      more = true;
      continue;
    }
    if (!await claimAudioLock(admin, situation)) {
      more = true;
      continue;
    }
    attempted = true;
    const result = await recordDailySituationAudio({
      admin,
      env,
      situation,
      maxClips: DAILY_SITUATION_AUDIO_CHUNK,
    });
    recorded += result.recorded;
    if (result.recorded === 0) await clearAudioStarted(admin, situation);
    if (result.remaining > 0) more = true;
  }
  if (more && recorded > 0) {
    try {
      await startDailySituationJob(env, requestUrl, '', deployContext);
    } catch (error) {
      console.error('daily situation follow-up failed', error instanceof Error ? error.message : 'error');
    }
  }
  return new Response('', { status: 202 });
};

export const config = {
  background: true,
};
