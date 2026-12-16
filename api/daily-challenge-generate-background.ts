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
 * Listening and grammar are saved on the same daily row so later bank growth cannot reshuffle them.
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
    const report = {
      ok: generated.ok,
      wrote: false,
      source: 'dry-run',
      level,
      title: generated.ok ? generated.reading.title : '',
      topic: generated.ok ? generated.reading.topicLabel : topic.label,
      story: generated.ok ? generated.reading.story : '',
      quiz: generated.ok ? generated.reading.quiz.map((item) => ({
        question: item.question,
        options: item.options,
        correctAnswer: item.correctAnswer,
      })) : [],
      problems: generated.ok ? [] : generated.problems,
      attempts: generated.attempts,
    };
    console.log(JSON.stringify({ dailyChallenge: 'dry-run', ...report }));
    return { statusCode: 200, body: JSON.stringify(report) };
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
      deadline: Date.now() + 150000,
      attemptBudgetMs: 40000,
      replaceBank: true,
    });
    console.log(JSON.stringify({
      dailyChallenge: 'background',
      day,
      level: item,
      reading: built?.reading?.title ?? '',
      source: built?.readingSource ?? '',
    }));
  }
  return { statusCode: 202, body: '' };
};
