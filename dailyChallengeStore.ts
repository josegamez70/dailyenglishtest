import type { SupabaseClient } from '@supabase/supabase-js';
import { CHALLENGE_DEDUP_AFTER } from './challengePick.ts';
import { generateLessonJson } from './api/generate.ts';
import { generateDailyReading } from './dailyChallengeGenerate.ts';
import { freshTopic, freshWindow } from './challengeFresh.ts';
import { bankUnavailable } from './exerciseBank.ts';
import { readEnvValue, type EnvMap } from './taskMail.ts';
import { timingSafeEqual } from 'node:crypto';

export type StoredReading = {
  title: string;
  topic: string;
  story: string;
  quiz: unknown[];
  vocabulary: { word: string; definition: string }[];
};

type Row = {
  payload: unknown;
  source: string;
  created_at: string;
};

const KIND = 'reading';
const PENDING_MS = 45_000;

export function geminiKey(env: EnvMap): string {
  return readEnvValue(env, 'API_KEY')
    || readEnvValue(env, 'GOOGLE_API_KEY')
    || readEnvValue(env, 'VITE_API_KEY')
    || readEnvValue(env, 'GENAI_API_KEY');
}

function sameSecret(header: string, expected: string): boolean {
  const got = header.trim();
  if (!expected || !got) return false;
  const left = Buffer.from(got);
  const right = Buffer.from(expected);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export function dailyChallengeJobOk(header: string, env: EnvMap): boolean {
  return sameSecret(header, readEnvValue(env, 'EXERCISE_BANK_JOB_SECRET'))
    || sameSecret(header, readEnvValue(env, 'TASKS_JOB_SECRET'));
}

export function readingFromPayload(payload: unknown): StoredReading | null {
  if (!payload || typeof payload !== 'object') return null;
  const row = payload as Record<string, unknown>;
  const title = typeof row.title === 'string' ? row.title.trim() : '';
  const story = typeof row.story === 'string' ? row.story.trim() : '';
  const quiz = Array.isArray(row.quiz) ? row.quiz : [];
  if (!title || !story || quiz.length < 5) return null;
  const vocabulary = Array.isArray(row.vocabulary)
    ? row.vocabulary.flatMap((item) => {
      if (!item || typeof item !== 'object') return [];
      const word = item as { word?: unknown; definition?: unknown };
      const term = typeof word.word === 'string' ? word.word.trim() : '';
      const definition = typeof word.definition === 'string' ? word.definition.trim() : '';
      return term && definition ? [{ word: term, definition }] : [];
    })
    : [];
  return { title, topic: typeof row.topic === 'string' ? row.topic : '', story, quiz, vocabulary };
}

function ready(row: Row | null): StoredReading | null {
  if (!row || (row.source !== 'generated' && row.source !== 'bank')) return null;
  return readingFromPayload(row.payload);
}

async function readRow(admin: SupabaseClient, day: string, level: string): Promise<{ row: Row | null; missing: boolean }> {
  const result = await admin
    .from('daily_challenges')
    .select('payload, source, created_at')
    .eq('madrid_day', day)
    .eq('level', level)
    .eq('kind', KIND)
    .maybeSingle();
  if (result.error) return { row: null, missing: bankUnavailable(result.error) };
  return { row: (result.data ?? null) as Row | null, missing: false };
}

async function claim(admin: SupabaseClient, day: string, level: string): Promise<'owner' | 'busy' | 'missing'> {
  const inserted = await admin.from('daily_challenges').insert({
    madrid_day: day,
    level,
    kind: KIND,
    source: 'pending',
    payload: {},
  }).select('madrid_day');
  if (!inserted.error) return 'owner';
  if (bankUnavailable(inserted.error)) return 'missing';
  const stale = new Date(Date.now() - PENDING_MS).toISOString();
  const taken = await admin
    .from('daily_challenges')
    .update({ created_at: new Date().toISOString() })
    .eq('madrid_day', day)
    .eq('level', level)
    .eq('kind', KIND)
    .eq('source', 'pending')
    .lt('created_at', stale)
    .select('madrid_day');
  if (taken.error) return bankUnavailable(taken.error) ? 'missing' : 'busy';
  return Array.isArray(taken.data) && taken.data.length > 0 ? 'owner' : 'busy';
}

async function recentStored(admin: SupabaseClient, day: string, level: string): Promise<{ titles: string[]; topics: string[] }> {
  const days = new Set(freshWindow(day));
  const result = await admin
    .from('daily_challenges')
    .select('madrid_day, payload')
    .eq('level', level)
    .eq('kind', KIND)
    .limit(80);
  if (result.error || !Array.isArray(result.data)) return { titles: [], topics: [] };
  const titles: string[] = [];
  const topics: string[] = [];
  for (const item of result.data) {
    const row = item as { madrid_day?: string; payload?: unknown };
    if (!row.madrid_day || !days.has(String(row.madrid_day).slice(0, 10))) continue;
    const reading = readingFromPayload(row.payload);
    if (!reading) continue;
    titles.push(reading.title);
    if (reading.topic) topics.push(reading.topic);
  }
  return { titles, topics };
}

async function save(admin: SupabaseClient, day: string, level: string, source: 'generated' | 'bank', reading: StoredReading): Promise<void> {
  await admin
    .from('daily_challenges')
    .update({ source, payload: reading })
    .eq('madrid_day', day)
    .eq('level', level)
    .eq('kind', KIND);
}

/** One shared reading for the day. Days through 4 December are left to the bank. */
export async function ensureDailyReading(input: {
  admin: SupabaseClient;
  day: string;
  level: 'B1' | 'B2' | 'C1';
  apiKey: string;
  avoidTitles: readonly string[];
  avoidTopics: readonly string[];
  bank: StoredReading | null;
  attempts: number;
  deadline: number;
}): Promise<{ reading: StoredReading | null; missing: boolean }> {
  if (input.day <= CHALLENGE_DEDUP_AFTER) return { reading: null, missing: false };
  const current = await readRow(input.admin, input.day, input.level);
  if (current.missing) return { reading: null, missing: true };
  const saved = ready(current.row);
  if (saved) return { reading: saved, missing: false };
  const owner = await claim(input.admin, input.day, input.level);
  if (owner === 'missing') return { reading: null, missing: true };
  if (owner === 'busy') {
    const again = await readRow(input.admin, input.day, input.level);
    return { reading: ready(again.row), missing: again.missing };
  }
  const storedAvoid = await recentStored(input.admin, input.day, input.level);
  const topic = freshTopic(input.day, input.level, [...input.avoidTopics, ...storedAvoid.topics]);
  const generated = input.apiKey
    ? await generateDailyReading({
      level: input.level,
      topic,
      avoidTitles: [...input.avoidTitles, ...storedAvoid.titles],
      avoidTopics: [...input.avoidTopics, ...storedAvoid.topics],
      attempts: input.attempts,
      complete: (prompt) => generateLessonJson(input.apiKey, prompt, input.deadline),
    })
    : { ok: false as const, problems: ['no key'] };
  if (generated.ok) {
    const reading: StoredReading = {
      title: generated.reading.title,
      topic: generated.reading.topicLabel,
      story: generated.reading.story,
      quiz: generated.reading.quiz,
      vocabulary: generated.reading.vocabulary,
    };
    await save(input.admin, input.day, input.level, 'generated', reading);
    return { reading, missing: false };
  }
  if (input.bank) {
    await save(input.admin, input.day, input.level, 'bank', input.bank);
    return { reading: input.bank, missing: false };
  }
  return { reading: null, missing: false };
}
