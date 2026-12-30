import { createClient } from '@supabase/supabase-js';
import { todayMadrid } from '../dailyChallenge.ts';
import { recordDailySituationAudio } from '../dailySituationAudio.ts';
import { DAILY_SITUATION_AUDIO_CHUNK, DAILY_SITUATION_GENERATE_DEADLINE_MS, dailySituationMayWrite, situationClips } from '../dailySituation.ts';
import { claimAudioLock, clearAudioStarted, ensureDailySituation, type StoredDailySituation } from '../dailySituationStore.ts';
import { dailyChallengeJobOk, geminiKey } from '../dailyChallengeStore.ts';
import { readEnvValue, runtimeEnv } from '../taskMail.ts';
import type { SituationLevel } from '../situations/types.ts';
import { startDailySituationJob } from './daily-situation-schedule.ts';

type HandlerEvent = {
  httpMethod?: string;
  headers?: Record<string, string | undefined> | null;
  body?: string | null;
};

function header(event: HandlerEvent, name: string): string {
  const headers = event.headers ?? {};
  return headers[name] || headers[name.toLowerCase()] || headers[name.toUpperCase()] || '';
}

function audioMissing(situation: StoredDailySituation): boolean {
  if (!situation.scenario) return false;
  return situationClips(situation.scenario).some((clip) => !situation.clips[clip.key]);
}

/**
 * Saves today's three scripts, then records one visit.
 * Any clips still missing start another background run. The learner is not on this call.
 */
export const handler = async (event: HandlerEvent) => {
  const env = runtimeEnv();
  if (!dailyChallengeJobOk(header(event, 'x-daily-situation-secret'), env)) {
    return { statusCode: 401, body: 'unauthorized' };
  }
  const host = header(event, 'x-forwarded-host') || header(event, 'host');
  if (!dailySituationMayWrite(env, host ? `https://${host}` : '')) {
    return { statusCode: 202, body: '' };
  }
  const apiKey = geminiKey(env);
  const url = readEnvValue(env, 'SUPABASE_URL') || readEnvValue(env, 'VITE_SUPABASE_URL');
  const key = readEnvValue(env, 'SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) return { statusCode: 200, body: JSON.stringify({ ok: false, problems: ['no database'] }) };
  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const day = todayMadrid();
  let requested: SituationLevel = 'B1';
  try {
    const parsed = JSON.parse(event.body || '{}') as { level?: string };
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
    const host = header(event, 'x-forwarded-host') || header(event, 'host');
    const origin = host ? `https://${host}` : '';
    try {
      await startDailySituationJob(env, origin);
    } catch (error) {
      console.error('daily situation follow-up failed', error instanceof Error ? error.message : 'error');
    }
  }
  return { statusCode: 202, body: '' };
};
