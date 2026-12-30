import type { ConfigOptions, QuizQuestion, VocabularyItem } from '../types';
import { normalizeQuiz } from '../quizNormalize';
import { parseDialogue, renderDialogue, type DialogueTurn } from '../dialogue';
import { accessToken, FREE_LIMIT_MESSAGE } from '../auth';
import { GRAMMAR_ITEM_COUNT, normalizeGrammarSet, type GrammarExerciseType, type GrammarLevel, type GrammarSet } from '../grammarSet';

type GenResponse = {
  story?: string;
  quiz?: unknown[];
  vocabulary?: { word?: string; definition?: string }[];
  dialogue?: unknown;
  resolvedTopic?: string;
  ok?: boolean;
  message?: string;
  banked?: boolean;
  bankId?: string;
  audioUrl?: string;
  audioSlowUrl?: string;
  audioBase64?: string;
  voicePair?: number;
  lessonsUsed?: number;
};

const API_URL = '/api/generate';

export async function loadCustomTopicAllowance(): Promise<{ limit: number; remaining: number } | null> {
  const token = await accessToken();
  if (!token) return null;
  const res = await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ customTopicAllowance: true }),
  });
  if (!res.ok) return null;
  const parsed = await res.json().catch(() => null) as { limit?: unknown; remaining?: unknown } | null;
  if (!parsed || typeof parsed.remaining !== 'number' || !Number.isFinite(parsed.remaining)) return null;
  const limit = typeof parsed.limit === 'number' && Number.isFinite(parsed.limit) ? parsed.limit : 1;
  return { limit, remaining: Math.max(0, Math.floor(parsed.remaining)) };
}

class TimeoutError extends Error {
  constructor() {
    super('The request took too long. Please try again.');
    this.name = 'TimeoutError';
  }
}

async function fetchWithTimeout(
  resource: RequestInfo,
  init: RequestInit,
  ms: number,
  external?: AbortSignal
) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  const onAbort = () => controller.abort();
  if (external) {
    if (external.aborted) controller.abort();
    else external.addEventListener('abort', onAbort);
  }
  try {
    return await fetch(resource, { ...init, signal: controller.signal });
  } catch (error) {
    if (external?.aborted) {
      const abortError = new Error('Cancelled');
      abortError.name = 'AbortError';
      throw abortError;
    }
    if (error instanceof Error && error.name === 'AbortError') throw new TimeoutError();
    throw error;
  } finally {
    clearTimeout(timer);
    external?.removeEventListener('abort', onAbort);
  }
}

async function fetchWithRetry(
  input: RequestInfo,
  init: RequestInit,
  external?: AbortSignal,
  tries = 2
) {
  let lastErr: unknown;
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetchWithTimeout(input, init, 28000, external);
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        let message = text || `HTTP ${res.status}`;
        let code: string | undefined;
        try {
          const parsed = JSON.parse(text) as { message?: string; error?: string; code?: string };
          if (parsed?.error === 'free_limit') {
            message = FREE_LIMIT_MESSAGE;
            code = 'free_limit';
          } else if (parsed?.code === 'custom_topic_limit') {
            message = parsed.message || message;
            code = 'custom_topic_limit';
          } else if (parsed?.error === 'pilot_expired') {
            message = parsed.message || 'Saved lessons and progress are still available. New lessons stay paused. No payment was started.';
            code = 'pilot_expired';
          } else if (parsed?.error === 'auth_required') message = 'Sign in. Daily English Test is free for now.';
          else if (parsed?.message) message = String(parsed.message);
        } catch {
          /* keep the raw text */
        }
        const error = new Error(message) as Error & { status?: number; code?: string };
        error.status = res.status;
        if (code) error.code = code;
        throw error;
      }
      return res;
    } catch (error) {
      lastErr = error;
      if (external?.aborted || (error instanceof Error && error.name === 'AbortError')) throw error;
      const status = Number((error as { status?: number })?.status || 0);
      const limitCode = (error as { code?: string }).code;
      const retryable = (status === 429 && limitCode !== 'custom_topic_limit') || status === 503 || status === 504;
      if (!retryable || i === tries - 1) throw error;
      await new Promise((resolve) => setTimeout(resolve, 400));
    }
  }
  throw lastErr;
}

export type StoryDraft = {
  story: string;
  vocabulary: VocabularyItem[];
  dialogue: DialogueTurn[];
  resolvedTopic?: string;
  audioUrl?: string;
  audioSlowUrl?: string;
  banked?: boolean;
  bankId?: string;
  voicePair?: number;
  quiz?: QuizQuestion[];
  lessonsUsed?: number;
};

function lessonPayload(config: ConfigOptions, extra: Record<string, unknown>) {
  return {
    prompt: JSON.stringify({
      level: config.level,
      topic: config.topic,
      wordCount: config.wordCount,
      questionCount: config.questionCount,
      vocabularyCount: 8,
      mode: config.practiceType === 'listening' ? 'listening' : 'reading',
      format: config.format === 'dialogue' ? 'dialogue' : 'text',
      speakers: config.speakers ?? [],
      ...(config.customTopic ? { customTopic: config.customTopic } : {}),
      ...(typeof config.playbackSpeed === 'number' ? { speed: config.playbackSpeed } : {}),
      ...extra,
    }),
  };
}

async function postGenerate(body: unknown, signal?: AbortSignal): Promise<GenResponse> {
  const token = await accessToken();
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetchWithRetry(
    API_URL,
    {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    },
    signal
  );
  const raw = await res.text();
  const clean = raw.replace(/^```json\s*|\s*```$/g, '').trim();
  try {
    return JSON.parse(clean) as GenResponse;
  } catch {
    throw new Error('The lesson could not be read. Please try again.');
  }
}

function lessonAudioUrl(data: GenResponse): string | undefined {
  const remote = typeof data.audioUrl === 'string' ? data.audioUrl.trim() : '';
  if (remote.startsWith('https://') || remote.startsWith('http://')) return remote;
  const encoded = typeof data.audioBase64 === 'string' ? data.audioBase64.replace(/\s+/g, '') : '';
  if (encoded.length > 64 && /^[A-Za-z0-9+/=]+$/.test(encoded)) return `data:audio/mpeg;base64,${encoded}`;
  return undefined;
}

function readStory(data: GenResponse, config: ConfigOptions): StoryDraft {
  if (data?.ok === false) {
    throw new Error(data.message || 'The lesson could not be created. Please try again.');
  }
  if (!data || typeof data.story !== 'string') {
    throw new Error('The lesson was incomplete. Please try again.');
  }
  const vocabulary = Array.isArray(data.vocabulary)
    ? data.vocabulary
        .map((item) => ({
          word: String(item?.word ?? '').trim(),
          definition: String(item?.definition ?? '').trim(),
        }))
        .filter((item) => item.word && item.definition)
    : [];
  const format = config.format === 'dialogue' ? 'dialogue' : 'text';
  let story = data.story.trim();
  let dialogue = format === 'dialogue' ? parseDialogue(data.dialogue) : [];
  if (format === 'dialogue' && dialogue.length === 0) dialogue = parseDialogue(story);
  if (dialogue.length) story = renderDialogue(dialogue);
  if (!story) throw new Error('The lesson was incomplete. Please try again.');
  const banked = data.banked === true;
  const quiz = banked
    ? normalizeQuiz(Array.isArray(data.quiz) ? data.quiz : []).filter((question) => question.question && question.options.length > 0)
    : undefined;
  return {
    story,
    vocabulary,
    dialogue,
    resolvedTopic: data.resolvedTopic ? String(data.resolvedTopic) : undefined,
    audioUrl: lessonAudioUrl(data),
    audioSlowUrl: typeof data.audioSlowUrl === 'string' && data.audioSlowUrl.startsWith('http') ? data.audioSlowUrl : undefined,
    banked,
    bankId: typeof data.bankId === 'string' ? data.bankId : undefined,
    voicePair: typeof data.voicePair === 'number' && Number.isInteger(data.voicePair) ? data.voicePair : undefined,
    quiz: quiz && quiz.length ? quiz : undefined,
    lessonsUsed: typeof data.lessonsUsed === 'number' ? data.lessonsUsed : undefined,
  };
}

/** A new signed URL for a listening mp3 this person was already given. */
/** Azure mp3 for the listening exercise in a task pack. A bank piece is re-signed. A live piece is spoken once and stored on the pack. */
export async function taskListeningAudio(input: {
  packId: string;
  speed?: number;
  slow?: boolean;
}, signal?: AbortSignal): Promise<string | null> {
  const token = await accessToken();
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetchWithRetry('/api/task-listening-audio', {
    method: 'POST',
    headers,
    body: JSON.stringify(input),
  }, signal, 1);
  let data: { audioUrl?: string; fallback?: string } = {};
  try {
    data = await res.json() as { audioUrl?: string; fallback?: string };
  } catch {
    data = {};
  }
  if (data.fallback === 'browser' || !res.ok) return null;
  return typeof data.audioUrl === 'string' && data.audioUrl.startsWith('http') ? data.audioUrl : null;
}

/** Azure mp3 for a saved listening lesson. A bank row is re-signed. Other lessons are spoken once and cached. */
export async function savedListeningAudio(savedLessonId: string, signal?: AbortSignal, speed = 1): Promise<string | null> {
  const token = await accessToken();
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetchWithRetry('/api/listening-saved-audio', {
    method: 'POST',
    headers,
    body: JSON.stringify({ savedLessonId, speed }),
  }, signal, 1);
  let data: { audioUrl?: string; fallback?: string } = {};
  try {
    data = await res.json() as { audioUrl?: string; fallback?: string };
  } catch {
    data = {};
  }
  if (data.fallback === 'browser' || !res.ok) return null;
  return typeof data.audioUrl === 'string' && data.audioUrl.startsWith('http') ? data.audioUrl : null;
}

/** A slower Azure mp3. Returns a URL, or a data URL when the lesson is not stored yet. */
export async function listeningSlowAudio(input: {
  speed: number;
  bankId?: string | null;
  savedLessonId?: string | null;
  format?: string;
  story?: string;
  dialogue?: DialogueTurn[];
  voicePair?: number | null;
}, signal?: AbortSignal): Promise<string | null> {
  const token = await accessToken();
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetchWithRetry('/api/listening-slow-audio', {
    method: 'POST',
    headers,
    body: JSON.stringify(input),
  }, signal, 1);
  let data: { audioUrl?: string; audioBase64?: string; fallback?: string } = {};
  try {
    data = await res.json() as { audioUrl?: string; audioBase64?: string; fallback?: string };
  } catch {
    data = {};
  }
  if (data.fallback === 'browser' || !res.ok) return null;
  if (typeof data.audioUrl === 'string' && data.audioUrl.startsWith('http')) return data.audioUrl;
  const encoded = typeof data.audioBase64 === 'string' ? data.audioBase64.replace(/\s+/g, '') : '';
  if (encoded.length > 64) return `data:audio/mpeg;base64,${encoded}`;
  return null;
}

export async function refreshListeningAudio(bankId: string, signal?: AbortSignal): Promise<string | null> {
  const token = await accessToken();
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetchWithRetry('/api/listening-audio', {
    method: 'POST',
    headers,
    body: JSON.stringify({ bankId }),
  }, signal, 1);
  const data = await res.json() as { audioUrl?: string };
  return typeof data.audioUrl === 'string' && data.audioUrl.startsWith('http') ? data.audioUrl : null;
}

export async function generateStoryAndQuiz(
  config: ConfigOptions,
  options?: { signal?: AbortSignal; onStory?: (draft: StoryDraft) => void }
): Promise<{
  story: string;
  quiz: QuizQuestion[];
  vocabulary: VocabularyItem[];
  dialogue: DialogueTurn[];
  resolvedTopic?: string;
  audioUrl?: string;
  audioSlowUrl?: string;
  banked?: boolean;
  bankId?: string;
  voicePair?: number;
}> {
  const storyData = await postGenerate(lessonPayload(config, { stage: 'story' }), options?.signal);
  const draft = readStory(storyData, config);
  options?.onStory?.(draft);
  if (draft.banked && draft.quiz && draft.quiz.length) {
    return { ...draft, quiz: draft.quiz };
  }

  const quizData = await postGenerate(
    lessonPayload(config, { stage: 'quiz', story: draft.story }),
    options?.signal
  );
  if (quizData?.ok === false) {
    throw new Error(quizData.message || 'The questions could not be created. Please try again.');
  }
  const quiz = normalizeQuiz(Array.isArray(quizData?.quiz) ? quizData.quiz : []).filter(
    (question) => question.question && question.options.length > 0
  );
  if (!quiz.length) throw new Error('The quiz was empty. Please try again.');

  return { ...draft, quiz };
}

export async function generateGrammarSet(
  input: { level: GrammarLevel; exercise: GrammarExerciseType; topic: string; targets?: readonly string[] },
  signal?: AbortSignal,
): Promise<GrammarSet & { lessonsUsed?: number }> {
  const data = await postGenerate({
    prompt: JSON.stringify({
      mode: 'grammar',
      level: input.level,
      exercise: input.exercise,
      topic: input.topic,
      count: GRAMMAR_ITEM_COUNT,
      ...(input.targets?.length ? { targets: input.targets } : {}),
    }),
  }, signal);
  const normalized = normalizeGrammarSet(data, input);
  if (!normalized.ok) throw new Error('The exercises could not be read. Please try again.');
  const lessonsUsed = typeof (data as { lessonsUsed?: number }).lessonsUsed === 'number'
    ? (data as { lessonsUsed: number }).lessonsUsed
    : undefined;
  return lessonsUsed == null ? normalized.set : { ...normalized.set, lessonsUsed };
}
