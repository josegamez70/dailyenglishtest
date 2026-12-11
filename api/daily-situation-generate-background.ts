import { createClient } from '@supabase/supabase-js';
import { todayMadrid } from '../dailyChallenge.ts';
import { recordDailySituationAudio } from '../dailySituationAudio.ts';
import { situationClips } from '../dailySituation.ts';
import { ensureDailySituation, markAudioStarted, type StoredDailySituation } from '../dailySituationStore.ts';
import { dailyChallengeJobOk, geminiKey } from '../dailyChallengeStore.ts';
import { readEnvValue, runtimeEnv } from '../taskMail.ts';
import type { SituationLevel } from '../situations/types.ts';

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

/** Builds today's three visits, then records any clips that are not stored yet. */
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
  const day = todayMadrid();
  const levels: SituationLevel[] = ['B1', 'B2', 'C1'];
  for (const level of levels) {
    const ensured = await ensureDailySituation({
      admin,
      day,
      level,
      apiKey,
      attempts: 3,
      deadline: Date.now() + 50000,
    });
    const situation = ensured.situation;
    console.log(JSON.stringify({
      dailySituation: 'background',
      day,
      level,
      source: situation?.source ?? '',
      title: situation?.scenario?.title ?? '',
      missing: ensured.missing,
    }));
    if (!situation?.scenario || !audioMissing(situation)) continue;
    await markAudioStarted(admin, situation);
    await recordDailySituationAudio({ admin, env, situation });
  }
  return { statusCode: 202, body: '' };
};
