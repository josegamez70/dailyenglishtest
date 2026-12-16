import { createClient } from '@supabase/supabase-js';
import { rehearsalAllowed, rehearsalDayOk } from '../challengePick.ts';
import { todayMadrid, type ChallengeLevel } from '../dailyChallenge.ts';
import { countWords } from '../lessonUtils.ts';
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

function json(status: number, body: unknown) {
  return { statusCode: status, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) };
}

/**
 * Preview-only. Runs the nightly reading, listening, and grammar pick for one future day
 * and stores that row. Production refuses it.
 */
export const handler = async (event: HandlerEvent) => {
  const env = runtimeEnv();
  if (!rehearsalAllowed(readEnvValue(env, 'CONTEXT'))) return json(404, { ok: false, problems: ['production'] });
  if (!dailyChallengeJobOk(header(event, 'x-daily-challenge-secret'), env)) return json(401, { ok: false, problems: ['unauthorized'] });
  let body: { day?: string; level?: string; useCurrentHistory?: boolean } = {};
  try {
    body = event.body ? JSON.parse(event.body) as typeof body : {};
  } catch {
    return json(400, { ok: false, problems: ['json'] });
  }
  const day = String(body.day ?? '');
  if (!rehearsalDayOk(day)) return json(400, { ok: false, problems: ['day'] });
  const level: ChallengeLevel = body.level === 'B1' || body.level === 'B2' || body.level === 'C1' ? body.level : 'B1';
  const apiKey = geminiKey(env);
  if (!apiKey) return json(200, { ok: false, problems: ['no key'] });
  const url = readEnvValue(env, 'SUPABASE_URL') || readEnvValue(env, 'VITE_SUPABASE_URL');
  const key = readEnvValue(env, 'SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) return json(200, { ok: false, problems: ['no database'] });
  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const historyEnd = body.useCurrentHistory ? todayMadrid() : day;
  const built = await piecesFor(admin, day, level, {
    apiKey,
    attempts: 3,
    deadline: Date.now() + 150000,
    attemptBudgetMs: 40000,
    replaceBank: true,
    allowOtherDay: true,
    historyDay: historyEnd,
  });
  if (!built) return json(200, { ok: false, problems: ['unavailable'], day, level, historyEnd });
  const report = {
    ok: built.readingSource === 'generated',
    day,
    level,
    historyEnd,
    source: built.readingSource,
    title: built.reading?.title ?? '',
    topic: built.reading?.topic ?? '',
    words: built.reading ? countWords(built.reading.story) : 0,
    problems: built.readingProblems,
    attempts: built.readingAttempts,
    listening: built.listening ? { title: built.listening.title, opening: built.listening.text.slice(0, 180) } : null,
    grammar: built.grammar ? { title: built.grammar.title, exercise: built.grammar.exercise } : null,
  };
  console.log(JSON.stringify({ dailyChallenge: 'rehearse', ...report, listening: report.listening?.title ?? '', grammar: report.grammar?.title ?? '' }));
  return json(200, report);
};
