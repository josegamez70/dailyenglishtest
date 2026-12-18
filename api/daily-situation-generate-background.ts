import { createClient } from '@supabase/supabase-js';
import { todayMadrid } from '../dailyChallenge.ts';
import { recordDailySituationAudio } from '../dailySituationAudio.ts';
import { isDailyRehearsalDay } from '../dailyArchive.ts';
import { DAILY_SITUATION_AUDIO_CHUNK, dailyClipList } from '../dailySituation.ts';
import { clearAudioStarted, ensureDailySituation, loadDailyPlacePlan, markAudioStarted, type StoredDailySituation } from '../dailySituationStore.ts';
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
  return dailyClipList(situation).some((clip) => !situation.clips[clip.key]);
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
  const apiKey = geminiKey(env);
  const url = readEnvValue(env, 'SUPABASE_URL') || readEnvValue(env, 'VITE_SUPABASE_URL');
  const key = readEnvValue(env, 'SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) return { statusCode: 200, body: JSON.stringify({ ok: false, problems: ['no database'] }) };
  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  let requested: SituationLevel = 'B1';
  let day = todayMadrid();
  try {
    const parsed = JSON.parse(event.body || '{}') as { level?: string; day?: string };
    if (parsed.level === 'B2' || parsed.level === 'C1') requested = parsed.level;
    if (isDailyRehearsalDay(parsed.day)) day = parsed.day;
  } catch {
    requested = 'B1';
  }
  const levels: SituationLevel[] = [requested, ...(['B1', 'B2', 'C1'] as SituationLevel[]).filter((item) => item !== requested)];
  const places = await loadDailyPlacePlan(admin, day);
  const ready: StoredDailySituation[] = [];
  for (const level of levels) {
    const ensured = await ensureDailySituation({
      admin,
      day,
      level,
      apiKey,
      attempts: 6,
      deadline: Date.now() + 200000,
      placeId: places?.[level],
    });
    console.log(JSON.stringify({
      dailySituation: 'background',
      day,
      level,
      source: ensured.situation?.source ?? '',
      format: ensured.situation?.format ?? '',
      placeId: ensured.situation?.placeId ?? '',
      title: ensured.situation?.scenario?.title ?? ensured.situation?.adventure?.title ?? '',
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
    attempted = true;
    await markAudioStarted(admin, situation);
    const result = await recordDailySituationAudio({
      admin,
      env,
      situation,
      maxClips: situation.adventure && situation.scenario ? 56 : situation.adventure ? 48 : DAILY_SITUATION_AUDIO_CHUNK,
    });
    recorded += result.recorded;
    if (result.recorded === 0) await clearAudioStarted(admin, situation);
    if (result.remaining > 0) more = true;
  }
  if (more && recorded > 0) {
    const host = header(event, 'x-forwarded-host') || header(event, 'host');
    const origin = host ? `https://${host}` : '';
    try {
      await startDailySituationJob(env, origin, requested, day === todayMadrid() ? '' : day);
    } catch (error) {
      console.error('daily situation follow-up failed', error instanceof Error ? error.message : 'error');
    }
  }
  return { statusCode: 202, body: '' };
};
