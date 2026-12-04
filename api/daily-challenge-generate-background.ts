import { createClient } from '@supabase/supabase-js';
import { CHALLENGE_DEDUP_AFTER } from '../challengePick.ts';
import { freshTopic } from '../challengeFresh.ts';
import { todayMadrid, type ChallengeLevel } from '../dailyChallenge.ts';
import { generateLessonJson } from './generate.ts';
import { generateDailyReading } from '../dailyChallengeGenerate.ts';
import { dailyChallengeJobOk, geminiKey } from '../dailyChallengeStore.ts';
import { readEnvValue, runtimeEnv } from '../taskMail.ts';
import { piecesFor } from './daily-challenge.ts';

type HandlerEvent = {
  httpMethod?: string;
  headers?: Record<string, string | undefined> | null;
  body?: string | null;
};

function header(event: HandlerEvent, name: string): string {
  const headers = event.headers ?? {};
  return headers[name] || headers[name.toLowerCase()] || headers[name.toUpperCase()] || '';
}

/**
 * Builds today's three readings, or returns one reading without saving when dryRun is true.
 * Listening and grammar stay on the bank rotation.
 */
export const handler = async (event: HandlerEvent) => {
  const env = runtimeEnv();
  if (!dailyChallengeJobOk(header(event, 'x-daily-challenge-secret'), env)) {
    return { statusCode: 401, body: 'unauthorized' };
  }
  let body: { dryRun?: boolean; level?: string } = {};
  try {
    body = event.body ? JSON.parse(event.body) as typeof body : {};
  } catch {
    body = {};
  }
  const apiKey = geminiKey(env);
  if (!apiKey) return { statusCode: 200, body: JSON.stringify({ ok: false, problems: ['no key'] }) };
  const level: ChallengeLevel = body.level === 'B1' || body.level === 'B2' || body.level === 'C1' ? body.level : 'C1';
  if (body.dryRun) {
    const topic = freshTopic(todayMadrid(), level, []);
    const generated = await generateDailyReading({
      level,
      topic,
      avoidTitles: ['Pricing the Winter Stock'],
      avoidTopics: [],
      attempts: 2,
      complete: (prompt) => generateLessonJson(apiKey, prompt, Date.now() + 50000),
    });
    if (!generated.ok) {
      return { statusCode: 200, body: JSON.stringify({ ok: false, problems: generated.problems, source: 'dry-run' }) };
    }
    return {
      statusCode: 200,
      body: JSON.stringify({
        ok: true,
        source: 'dry-run',
        level,
        title: generated.reading.title,
        topic: generated.reading.topicLabel,
        start: generated.reading.story.slice(0, 180),
      }),
    };
  }
  const day = todayMadrid();
  if (day <= CHALLENGE_DEDUP_AFTER) {
    return { statusCode: 200, body: JSON.stringify({ ok: true, skipped: true, day }) };
  }
  const url = readEnvValue(env, 'SUPABASE_URL') || readEnvValue(env, 'VITE_SUPABASE_URL');
  const key = readEnvValue(env, 'SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) return { statusCode: 200, body: JSON.stringify({ ok: false, problems: ['no database'] }) };
  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const levels = ['B1', 'B2', 'C1'] as const;
  for (const item of levels) {
    const built = await piecesFor(admin, day, item, {
      apiKey,
      attempts: 3,
      deadline: Date.now() + 50000,
    });
    console.log(JSON.stringify({
      dailyChallenge: 'background',
      day,
      level: item,
      reading: built?.reading?.title ?? '',
    }));
  }
  return { statusCode: 202, body: '' };
};
