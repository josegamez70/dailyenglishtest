import type { SupabaseClient } from '@supabase/supabase-js';
import { CHALLENGE_DEDUP_AFTER, shouldReplaceBankReading, type ServedMark } from './challengePick.ts';
import { generateLessonJson } from './api/generate.ts';
import { generateDailyReading, type ReadingAttempt } from './dailyChallengeGenerate.ts';
import { freshTopic, freshWindow } from './challengeFresh.ts';
import { todayMadrid } from './dailyChallenge.ts';
import { bankUnavailable } from './exerciseBank.ts';
import { readEnvValue, type EnvMap } from './taskMail.ts';
import { timingSafeEqual } from 'node:crypto';

export type StoredReading = {
  title: string;
  topic: string;
  story: string;
  quiz: unknown[];
  vocabulary: { word: string; definition: string }[];
  bankId?: string;
  retryAt?: string;
};

/** A failed replacement waits half an hour before the page asks for another try. */
export function retryDue(retryAt: string | undefined, now = Date.now()): boolean {
  if (!retryAt) return true;
  const then = Date.parse(retryAt);
  return !Number.isFinite(then) || now - then >= 30 * 60 * 1000;
}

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
  const bankId = typeof row.bankId === 'string' ? row.bankId : '';
  const retryAt = typeof row.retryAt === 'string' ? row.retryAt : '';
  return { title, topic: typeof row.topic === 'string' ? row.topic : '', story, quiz, vocabulary, bankId, retryAt };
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
    .order('madrid_day', { ascending: false })
    .limit(120);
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

export async function dayHasAttempt(admin: SupabaseClient, day: string): Promise<boolean> {
  const result = await admin.from('daily_challenge_attempts').select('user_id').eq('madrid_day', day).limit(1);
  if (result.error) return true;
  return Array.isArray(result.data) && result.data.length > 0;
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
  /** Each model call gets this long, instead of sharing one clock across every retry. */
  attemptBudgetMs?: number;
  /** A bank row for today can be replaced when nobody has started. */
  replaceBank?: boolean;
  /** Look up recent topics and served pieces against this day. A rehearsal can use today. */
  historyDay?: string;
  /** Replace a bank row even when the saved day is not today. Rehearsal days only. */
  allowOtherDay?: boolean;
}): Promise<{ reading: StoredReading | null; missing: boolean; source: string; problems: string[]; attempts: ReadingAttempt[] }> {
  const empty = { reading: null as StoredReading | null, missing: false, source: '', problems: [] as string[], attempts: [] as ReadingAttempt[] };
  if (input.day <= CHALLENGE_DEDUP_AFTER) return empty;
  const current = await readRow(input.admin, input.day, input.level);
  if (current.missing) return { ...empty, missing: true };
  const saved = ready(current.row);
  const replace = Boolean(saved && current.row && shouldReplaceBankReading({
    source: current.row.source,
    day: input.day,
    today: todayMadrid(),
    hasAttempt: input.replaceBank ? await dayHasAttempt(input.admin, input.day) : true,
    allowOtherDay: input.allowOtherDay,
  }));
  if (saved && !replace) return { reading: saved, missing: false, source: current.row?.source ?? '', problems: [], attempts: [] };
  if (!saved) {
    const owner = await claim(input.admin, input.day, input.level);
    if (owner === 'missing') return { ...empty, missing: true };
    if (owner === 'busy') {
      const again = await readRow(input.admin, input.day, input.level);
      return { reading: ready(again.row), missing: again.missing, source: again.row?.source ?? '', problems: [], attempts: [] };
    }
  }
  const storedAvoid = await recentStored(input.admin, input.historyDay ?? input.day, input.level);
  const topic = freshTopic(input.day, input.level, [...input.avoidTopics, ...storedAvoid.topics]);
  const budget = input.attemptBudgetMs ?? 40000;
  const generated = input.apiKey && input.attempts > 0
    ? await generateDailyReading({
      level: input.level,
      topic,
      avoidTitles: [...input.avoidTitles, ...storedAvoid.titles],
      avoidTopics: [...input.avoidTopics, ...storedAvoid.topics],
      attempts: input.attempts,
      complete: (prompt) => generateLessonJson(input.apiKey, prompt, Math.min(input.deadline, Date.now() + budget)),
    })
    : { ok: false as const, problems: input.attempts > 0 ? ['no key'] : ['skipped'], attempts: [] };
  const problems = generated.ok ? [] : generated.problems;
  console.log(JSON.stringify({
    dailyChallenge: 'reading',
    day: input.day,
    level: input.level,
    topic: topic.label,
    topicFresh: topic.fresh,
    outcome: generated.ok ? 'generated' : (replace ? 'kept-bank' : (input.bank ? 'bank' : 'empty')),
    problems,
    attempts: generated.attempts,
  }));
  if (generated.ok) {
    const reading: StoredReading = {
      title: generated.reading.title,
      topic: generated.reading.topicLabel,
      story: generated.reading.story,
      quiz: generated.reading.quiz,
      vocabulary: generated.reading.vocabulary,
    };
    await save(input.admin, input.day, input.level, 'generated', reading);
    return { reading, missing: false, source: 'generated', problems, attempts: generated.attempts };
  }
  if (replace && saved) {
    await save(input.admin, input.day, input.level, 'bank', { ...saved, retryAt: new Date().toISOString() });
    return { reading: saved, missing: false, source: 'bank', problems, attempts: generated.attempts };
  }
  if (input.bank) {
    await save(input.admin, input.day, input.level, 'bank', input.bank);
    return { reading: input.bank, missing: false, source: 'bank', problems, attempts: generated.attempts };
  }
  return { ...empty, problems, attempts: generated.attempts };
}

export async function readServedMarks(admin: SupabaseClient, day: string, level: string, kind: string): Promise<ServedMark[]> {
  const result = await admin
    .from('daily_challenges')
    .select('madrid_day, payload')
    .eq('level', level)
    .eq('kind', kind)
    .order('madrid_day', { ascending: false })
    .limit(200);
  if (result.error || !Array.isArray(result.data)) return [];
  return result.data.flatMap((item) => {
    const row = item as { madrid_day?: string; payload?: unknown };
    const servedDay = String(row.madrid_day ?? '').slice(0, 10);
    if (!servedDay || servedDay >= day) return [];
    const payload = row.payload && typeof row.payload === 'object' ? row.payload as Record<string, unknown> : {};
    const reading = readingFromPayload(row.payload);
    const title = reading?.title || (typeof payload.title === 'string' ? payload.title : '');
    const id = reading?.bankId || (typeof payload.bankId === 'string' ? payload.bankId : '');
    const opening = typeof payload.opening === 'string' ? payload.opening : (reading?.story ?? '');
    if (!id && !title) return [];
    return [{ day: servedDay, id, title, opening }];
  });
}

export async function ensureDailyBankPiece(input: {
  admin: SupabaseClient;
  day: string;
  level: string;
  kind: 'listening' | 'grammar';
  historyDay?: string;
  choose: (served: ServedMark[]) => { bankId: string; title: string; opening: string } | null;
}): Promise<{ bankId: string; title: string; opening: string } | null> {
  if (input.day <= CHALLENGE_DEDUP_AFTER) return null;
  const result = await input.admin
    .from('daily_challenges')
    .select('payload, source')
    .eq('madrid_day', input.day)
    .eq('level', input.level)
    .eq('kind', input.kind)
    .maybeSingle();
  if (result.error) return null;
  const payload = result.data?.payload && typeof result.data.payload === 'object'
    ? result.data.payload as Record<string, unknown>
    : null;
  const storedId = payload && typeof payload.bankId === 'string' ? payload.bankId : '';
  if (storedId && result.data?.source !== 'pending') {
    return {
      bankId: storedId,
      title: typeof payload?.title === 'string' ? payload.title : '',
      opening: typeof payload?.opening === 'string' ? payload.opening : '',
    };
  }
  const served = await readServedMarks(input.admin, input.historyDay ?? input.day, input.level, input.kind);
  const chosen = input.choose(served);
  if (!chosen) return null;
  if (!result.data) {
    const inserted = await input.admin.from('daily_challenges').insert({
      madrid_day: input.day,
      level: input.level,
      kind: input.kind,
      source: 'bank',
      payload: chosen,
    });
    if (!inserted.error) return chosen;
  }
  await input.admin.from('daily_challenges').update({ source: 'bank', payload: chosen })
    .eq('madrid_day', input.day)
    .eq('level', input.level)
    .eq('kind', input.kind);
  return chosen;
}
