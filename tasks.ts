import { LEVELS, QUESTION_COUNTS, selectableTopics, TOPICS, WILDCARD_TOPIC, WORD_COUNTS } from './constants.ts';
import { FREE_LIMIT_MESSAGE } from './freeLessons.ts';

/** Newest days of task packs kept per person. Older days are deleted by a database trigger. */
export const TASK_DAY_LIMIT = 5;

export type PacksPerDay = 1 | 2 | 3;

export const TASK_PERIOD_ZONE = 'Europe/Madrid';

export type TaskFrequency = 'daily' | 'weekly';
export type TaskLevel = 'beginner' | 'intermediate' | 'advanced';
export type TaskFormat = 'text' | 'dialogue';
export type TaskGrammarLevel = 'B1' | 'B2' | 'C1';
export type TaskGrammarExercise = 'blanks' | 'phrasal' | 'order';
/** Empty means the pack stays reading, listening, and grammar only. */
export type TaskVocabularyMode = '' | 'flashcards' | 'quiz';

export type TaskSettings = {
  enabled: boolean;
  emailReminders: boolean;
  frequency: TaskFrequency;
  level: TaskLevel;
  topic: string;
  wordCount: number;
  questionCount: number;
  readingFormat: TaskFormat;
  listeningFormat: TaskFormat;
  /** Reading topic. Listening has its own topic. */
  listeningTopic: string;
  grammarLevel: TaskGrammarLevel;
  grammarExercise: TaskGrammarExercise;
  /** Unused. Tasks no longer accept a typed grammar topic. Kept so older rows still load. */
  grammarTopic: string;
  /** How many packs a daily schedule issues. A weekly schedule still issues one. */
  packsPerDay: PacksPerDay;
  /** Optional extra activity. Empty leaves existing packs unchanged. */
  vocabularyMode: TaskVocabularyMode;
};

export const DEFAULT_TASK_SETTINGS: TaskSettings = {
  enabled: false,
  emailReminders: false,
  frequency: 'daily',
  level: 'beginner',
  topic: 'daily life',
  wordCount: 100,
  questionCount: 5,
  readingFormat: 'text',
  listeningFormat: 'text',
  listeningTopic: 'daily life',
  grammarLevel: 'B1',
  grammarExercise: 'blanks',
  grammarTopic: '',
  packsPerDay: 1,
  vocabularyMode: '',
};

/** Saved B1, B2, or C1. A blank or unknown value becomes B2. */
export function registrationCefr(level: string | null | undefined): TaskGrammarLevel {
  const key = String(level ?? '').trim().toUpperCase();
  if (key === 'B1' || key === 'A1' || key === 'A2' || key === 'BEGINNER') return 'B1';
  if (key === 'C1' || key === 'C2' || key === 'ADVANCED') return 'C1';
  if (key === 'B2' || key === 'INTERMEDIATE') return 'B2';
  return 'B2';
}

/**
 * Default daily Task packs email for a first registration or a backfill.
 * Daily, 1 pack, shuffled topics and grammar exercise, reading text, listening dialogue.
 */
export function defaultDailyTaskSettings(
  level: string | null | undefined,
  random: () => number = Math.random,
): TaskSettings {
  const cefr = registrationCefr(level);
  const next: TaskSettings = {
    ...DEFAULT_TASK_SETTINGS,
    enabled: true,
    emailReminders: true,
    frequency: 'daily',
    packsPerDay: 1,
    level: taskLevelFrom(cefr),
    grammarLevel: cefr,
    readingFormat: 'text',
    listeningFormat: 'dialogue',
    topic: 'daily life',
    listeningTopic: 'daily life',
    grammarExercise: 'blanks',
    vocabularyMode: '',
  };
  return { ...next, ...shuffleTaskChoices(next, random) };
}

export type TaskStep =
  | 'reading-story'
  | 'reading-quiz'
  | 'listening-story'
  | 'listening-quiz'
  | 'listening-audio'
  | 'grammar'
  | 'done';

export type TaskBlockReason = 'free_limit' | 'pilot_expired' | 'missing';

export type PracticePiece = {
  story: string;
  quiz: unknown[];
  vocabulary: unknown[];
  dialogue: unknown[];
  format: TaskFormat;
  level: string;
  levelLabel: string;
  topic: string;
  title: string;
  speakers: { name: string; gender: 'female' | 'male' }[];
  wordCount: number;
  questionCount: number;
  /** Set when this piece came from the exercise bank, so a withheld pack can release it. */
  bankId?: string;
  /** Private-bucket mp3 for a live task listening piece. A bank piece uses bankId instead. */
  audioPath?: string;
  audioSlowPath?: string;
  /** Dialogue cast index, or monologue voice index, kept so the slower file uses the same Azure voice. */
  voicePair?: number;
  /** Set when Azure could not store the normal mp3, so pack creation can continue. */
  audioAttempted?: boolean;
};

export type GrammarPiece = {
  level: TaskGrammarLevel;
  exercise: TaskGrammarExercise;
  topic: string;
  title: string;
  items: unknown[];
  /** Set when this piece came from the exercise bank, so a withheld pack can release it. */
  bankId?: string;
};

const LEVEL_VALUES = new Set<TaskLevel>(['beginner', 'intermediate', 'advanced']);
const FORMATS = new Set<TaskFormat>(['text', 'dialogue']);
const GRAMMAR_LEVELS = new Set<TaskGrammarLevel>(['B1', 'B2', 'C1']);
const GRAMMAR_EXERCISES = new Set<TaskGrammarExercise>(['blanks', 'phrasal', 'order']);

/** A saved "custom" grammar exercise, or any unknown value, uses the default exercise. */
export function taskGrammarExercise(value: unknown): TaskGrammarExercise {
  return value === 'phrasal' || value === 'order' || value === 'blanks' ? value : 'blanks';
}

/**
 * Topics a task pack may use at this level.
 * Beginner, Intermediate, and Advanced all use the same catalog.
 * Any topic is a separate manual choice. Shuffle does not pick it.
 */
/** B1, B2, and C1 are the same bands as Beginner, Intermediate, and Advanced. */
export function taskLevelFrom(level: string): TaskLevel {
  const value = level.trim();
  if (value === 'intermediate' || value === 'B2' || value === 'b2') return 'intermediate';
  if (value === 'advanced' || value === 'C1' || value === 'c1' || value === 'C2' || value === 'c2') return 'advanced';
  return 'beginner';
}

export function topicsForTaskLevel(level: string): { value: string; label: string }[] {
  if (!String(level ?? '').trim()) return [];
  return selectableTopics().map((topic) => ({ value: topic.value, label: topic.label }));
}

export function shuffleResultLine(settings: Pick<TaskSettings, 'level' | 'topic' | 'listeningTopic' | 'grammarExercise'>): string {
  const options = taskTopicOptions(taskLevelFrom(settings.level));
  const reading = options.find((item) => item.value === settings.topic)?.label ?? settings.topic;
  const listening = options.find((item) => item.value === settings.listeningTopic)?.label ?? settings.listeningTopic;
  const grammar = settings.grammarExercise === 'phrasal'
    ? 'Phrasal verbs'
    : settings.grammarExercise === 'order'
      ? 'Put in order'
      : 'Fill in the blanks';
  return `Shuffled: ${reading} · ${listening} · ${grammar}`;
}

/** Grammar exercises a task pack may use at this level. Custom is not one of them. */
export function grammarExercisesForLevel(level: TaskGrammarLevel): TaskGrammarExercise[] {
  if (!GRAMMAR_LEVELS.has(level)) return [];
  return ['blanks', 'phrasal', 'order'];
}

export function taskTopicOptions(level: TaskLevel): { value: string; label: string }[] {
  const allowed = new Set(topicsForTaskLevel(level).map((topic) => topic.value));
  return TOPICS
    .filter((topic) => topic.value === WILDCARD_TOPIC || allowed.has(topic.value))
    .map((topic) => ({ value: topic.value, label: topic.label }));
}

export function taskGrammarRequest(settings: Pick<TaskSettings, 'grammarLevel' | 'grammarExercise'>): {
  level: TaskGrammarLevel;
  exercise: TaskGrammarExercise;
  topic: string;
} {
  return {
    level: settings.grammarLevel,
    exercise: taskGrammarExercise(settings.grammarExercise),
    topic: '',
  };
}

function pickOther<T>(items: readonly T[], current: T, random: () => number): T {
  if (items.length === 0) return current;
  const others = items.filter((item) => item !== current);
  const pool = others.length > 0 ? others : items;
  const roll = random();
  const safe = Number.isFinite(roll) ? roll : 0;
  const index = Math.min(pool.length - 1, Math.max(0, Math.floor(safe * pool.length)));
  return pool[index];
}

/** Fills the reading topic, the listening topic, and the grammar exercise. Does not save. */
export function shuffleTaskChoices(
  settings: Pick<TaskSettings, 'level' | 'grammarLevel' | 'topic' | 'listeningTopic' | 'grammarExercise'>,
  random: () => number = Math.random,
): Pick<TaskSettings, 'topic' | 'listeningTopic' | 'grammarExercise'> {
  const topics = topicsForTaskLevel(settings.level).map((topic) => topic.value);
  return {
    topic: pickOther(topics, settings.topic, random),
    listeningTopic: pickOther(topics, settings.listeningTopic, random),
    grammarExercise: pickOther(grammarExercisesForLevel(settings.grammarLevel), settings.grammarExercise, random),
  };
}

export function taskVocabularyMode(value: unknown): TaskVocabularyMode {
  return value === 'flashcards' || value === 'quiz' ? value : '';
}

/** Flashcards need one saved word. A quiz needs four words that have a meaning. */
export function vocabularyPracticeReady(mode: TaskVocabularyMode, words: readonly { meaning: string }[]): boolean {
  if (mode === 'flashcards') return words.length > 0;
  if (mode === 'quiz') return words.filter((word) => word.meaning.trim()).length >= 4;
  return false;
}

/**
 * The three exercises still complete a pack.
 * Vocabulary builder counts only when it is turned on and there are enough saved words.
 */
export function taskPackIsComplete(input: {
  readingDone: boolean;
  listeningDone: boolean;
  grammarDone: boolean;
  vocabularyMode: TaskVocabularyMode;
  vocabularyDone: boolean;
  vocabularyReady: boolean;
}): boolean {
  const core = input.readingDone && input.listeningDone && input.grammarDone;
  if (!input.vocabularyMode || !input.vocabularyReady) return core;
  return core && input.vocabularyDone;
}

/** How many exercises count toward the pack the learner is looking at. */
export function taskPackProgress(input: {
  readingDone: boolean;
  listeningDone: boolean;
  grammarDone: boolean;
  vocabularyMode: TaskVocabularyMode;
  vocabularyDone: boolean;
  vocabularyReady: boolean;
}): { done: number; total: number } {
  const slots = [input.readingDone, input.listeningDone, input.grammarDone];
  if (input.vocabularyMode && input.vocabularyReady) slots.push(input.vocabularyDone);
  return { done: slots.filter(Boolean).length, total: slots.length };
}

const VOCAB_MODE_KEY = 'taskVocabularyMode';
const VOCAB_DONE_KEY = 'taskVocabularyDone';

export function readStoredVocabularyMode(userId: string): TaskVocabularyMode {
  try {
    return taskVocabularyMode(localStorage.getItem(`${VOCAB_MODE_KEY}:${userId}`));
  } catch {
    return '';
  }
}

export function storeVocabularyMode(userId: string, mode: TaskVocabularyMode) {
  try {
    localStorage.setItem(`${VOCAB_MODE_KEY}:${userId}`, mode);
  } catch {
    /* private browsing */
  }
}

export function readStoredVocabularyDone(packId: string): boolean {
  try {
    return localStorage.getItem(`${VOCAB_DONE_KEY}:${packId}`) === '1';
  } catch {
    return false;
  }
}

export function storeVocabularyDone(packId: string) {
  try {
    localStorage.setItem(`${VOCAB_DONE_KEY}:${packId}`, '1');
  } catch {
    /* private browsing */
  }
}

export function isMissingVocabularyColumn(error: { message?: string; code?: string; details?: string } | null): boolean {
  if (!error) return false;
  const text = `${error.code ?? ''} ${error.message ?? ''} ${error.details ?? ''}`.toLowerCase();
  return text.includes('vocabulary_mode') || text.includes('vocabulary_done');
}

export function isMissingListeningTopicColumn(error: { message?: string; code?: string; details?: string } | null): boolean {
  if (!error) return false;
  const text = `${error.code ?? ''} ${error.message ?? ''} ${error.details ?? ''}`.toLowerCase();
  return text.includes('listening_topic');
}

const WORD_VALUES = new Set(WORD_COUNTS.map((item) => item.value));
const QUESTION_VALUES = new Set(QUESTION_COUNTS.map((item) => item.value));
const TOPIC_VALUES = new Set(TOPICS.map((item) => item.value));

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

export function taskLevelLabel(level: string): string {
  return LEVELS.find((item) => item.value === level)?.label ?? level;
}

export function normalizeTaskSettings(input: unknown): TaskSettings | null {
  const raw = asRecord(input);
  if (!raw) return null;
  const frequency: TaskFrequency | null = raw.frequency === 'weekly' ? 'weekly' : raw.frequency === 'daily' ? 'daily' : null;
  const level = LEVEL_VALUES.has(raw.level as TaskLevel) ? raw.level as TaskLevel : null;
  const readingFormat = FORMATS.has(raw.readingFormat as TaskFormat) ? raw.readingFormat as TaskFormat : null;
  const listeningFormat = FORMATS.has(raw.listeningFormat as TaskFormat) ? raw.listeningFormat as TaskFormat : null;
  const grammarLevel = GRAMMAR_LEVELS.has(raw.grammarLevel as TaskGrammarLevel) ? raw.grammarLevel as TaskGrammarLevel : null;
  const wordCount = Number(raw.wordCount);
  const questionCount = Number(raw.questionCount);
  const topic = typeof raw.topic === 'string' ? raw.topic.trim() : '';
  if (!frequency || !level || !readingFormat || !listeningFormat || !grammarLevel) return null;
  if (!WORD_VALUES.has(wordCount) || !QUESTION_VALUES.has(questionCount)) return null;
  if (!TOPIC_VALUES.has(topic)) return null;
  const listeningRaw = typeof raw.listeningTopic === 'string' ? raw.listeningTopic.trim() : '';
  const listeningTopic = TOPIC_VALUES.has(listeningRaw) ? listeningRaw : topic;
  const grammarExercise = taskGrammarExercise(raw.grammarExercise);
  const packsRaw = Number(raw.packsPerDay);
  const packsPerDay: PacksPerDay = packsRaw === 2 || packsRaw === 3 ? packsRaw : 1;
  const vocabularyMode = taskVocabularyMode(raw.vocabularyMode);
  return {
    enabled: raw.enabled === true,
    emailReminders: raw.emailReminders === true,
    frequency,
    level,
    topic,
    wordCount,
    questionCount,
    readingFormat,
    listeningFormat,
    listeningTopic,
    grammarLevel,
    grammarExercise,
    grammarTopic: '',
    packsPerDay,
    vocabularyMode,
  };
}

/** Daily schedules issue 1, 2, or 3 packs. Weekly stays one pack for the week. */
export function issuedPackCount(settings: Pick<TaskSettings, 'frequency' | 'packsPerDay'>): number {
  if (settings.frequency === 'weekly') return 1;
  return settings.packsPerDay;
}

export function settingsFromRow(row: Record<string, unknown> | null): TaskSettings {
  if (!row) return { ...DEFAULT_TASK_SETTINGS };
  return normalizeTaskSettings({
    enabled: row.enabled,
    emailReminders: row.email_reminders,
    frequency: row.frequency,
    level: row.level,
    topic: row.topic,
    wordCount: row.word_count,
    questionCount: row.question_count,
    readingFormat: row.reading_format,
    listeningFormat: row.listening_format,
    listeningTopic: row.listening_topic,
    grammarLevel: row.grammar_level,
    grammarExercise: row.grammar_exercise,
    grammarTopic: row.grammar_topic,
    packsPerDay: row.packs_per_day,
    vocabularyMode: row.vocabulary_mode,
  }) ?? { ...DEFAULT_TASK_SETTINGS };
}

export function settingsToRow(userId: string, settings: TaskSettings): Record<string, unknown> {
  return {
    user_id: userId,
    enabled: settings.enabled,
    email_reminders: settings.emailReminders,
    frequency: settings.frequency,
    level: settings.level,
    topic: settings.topic,
    word_count: settings.wordCount,
    question_count: settings.questionCount,
    reading_format: settings.readingFormat,
    listening_format: settings.listeningFormat,
    listening_topic: settings.listeningTopic,
    grammar_level: settings.grammarLevel,
    grammar_exercise: taskGrammarExercise(settings.grammarExercise),
    grammar_topic: '',
    packs_per_day: settings.packsPerDay,
    vocabulary_mode: taskVocabularyMode(settings.vocabularyMode),
  };
}

export function madridDateParts(now: Date): { year: number; month: number; day: number } {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: TASK_PERIOD_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const read = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  return { year: read('year'), month: read('month'), day: read('day') };
}

/** ISO week for a calendar date. Week 1 is the week of the first Thursday. */
export function isoWeek(year: number, month: number, day: number): { weekYear: number; week: number } {
  const date = new Date(Date.UTC(year, month - 1, day));
  const weekday = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - weekday);
  const weekYear = date.getUTCFullYear();
  const yearStart = new Date(Date.UTC(weekYear, 0, 1));
  const week = Math.ceil((((date.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return { weekYear, week };
}

/** Daily key is the Madrid date. Weekly key is the Madrid ISO week, starting Monday. */
export function periodKey(frequency: TaskFrequency, now = new Date()): string {
  const { year, month, day } = madridDateParts(now);
  if (frequency === 'weekly') {
    const week = isoWeek(year, month, day);
    return `${week.weekYear}-W${String(week.week).padStart(2, '0')}`;
  }
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function madridDayKey(now = new Date()): string {
  return periodKey('daily', now);
}

export function shiftMadridDay(key: string, days: number): string {
  const [year, month, day] = key.split('-').map((part) => Number(part));
  if (!year || !month || !day) return key;
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function packDayHeading(dayKey: string, todayKey: string): string {
  if (dayKey === todayKey) return 'Today';
  if (dayKey === shiftMadridDay(todayKey, -1)) return 'Yesterday';
  return periodLabel('daily', dayKey);
}

export function groupTaskPacks<T extends { createdAt: string; packSlot: number }>(
  packs: T[],
  today = new Date(),
): { key: string; label: string; packs: T[] }[] {
  const todayKey = madridDayKey(today);
  const groups = new Map<string, T[]>();
  for (const pack of packs) {
    const key = madridDayKey(new Date(pack.createdAt));
    const list = groups.get(key) ?? [];
    list.push(pack);
    groups.set(key, list);
  }
  return [...groups.entries()]
    .sort((left, right) => right[0].localeCompare(left[0]))
    .map(([key, items]) => ({
      key,
      label: packDayHeading(key, todayKey),
      packs: [...items].sort((left, right) => left.packSlot - right.packSlot),
    }));
}

export function periodLabel(frequency: TaskFrequency, key: string): string {
  if (frequency === 'weekly') return `Week ${key.replace('-W', ' week ')}`;
  const [year, month, day] = key.split('-').map((part) => Number(part));
  if (!year || !month || !day) return key;
  const date = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(date);
}

/**
 * A task pack is one learning session.
 * A pilot academy does not pause new packs. A former student who has left can still be paused.
 * The old 12-lesson count does not stop a pack.
 */
export function taskGenerationDecision(block: string): {
  generate: boolean;
  consumeLessons: 0 | 1;
  reason: 'ok' | TaskBlockReason;
} {
  if (block === 'ok_unlimited' || block === 'ok_free' || block === 'free_limit') {
    return { generate: true, consumeLessons: 0, reason: 'ok' };
  }
  if (block === 'pilot_expired') return { generate: false, consumeLessons: 0, reason: 'pilot_expired' };
  if (block === 'missing') return { generate: false, consumeLessons: 0, reason: 'missing' };
  return { generate: true, consumeLessons: 0, reason: 'ok' };
}

export function isPracticePiece(value: unknown): value is PracticePiece {
  const raw = asRecord(value);
  if (!raw || typeof raw.story !== 'string' || raw.story.trim().length < 20) return false;
  if (raw.format !== 'text' && raw.format !== 'dialogue') return false;
  return true;
}

export function practiceHasQuiz(value: unknown): boolean {
  const raw = asRecord(value);
  return Array.isArray(raw?.quiz) && raw.quiz.length > 0;
}

/** A live listening piece still needs its Azure mp3. A bank piece already has one. */
export function listeningNeedsStoredAudio(piece: unknown): boolean {
  const raw = asRecord(piece);
  if (!raw) return false;
  if (typeof raw.bankId === 'string' && raw.bankId.trim()) return false;
  if (typeof raw.audioPath === 'string' && raw.audioPath.trim()) return false;
  if (raw.audioAttempted === true) return false;
  return true;
}

export function taskPackStatusLine(finished: boolean, when: string): { heading: string; line: string } {
  if (finished) {
    return { heading: 'This pack is complete', line: `${when}. You have finished this pack.` };
  }
  return { heading: 'This pack', line: `${when}. It is ready to complete.` };
}

export function isGrammarPiece(value: unknown): value is GrammarPiece {
  const raw = asRecord(value);
  if (!raw || !Array.isArray(raw.items) || raw.items.length === 0) return false;
  return GRAMMAR_LEVELS.has(raw.level as TaskGrammarLevel) && GRAMMAR_EXERCISES.has(raw.exercise as TaskGrammarExercise);
}

export function nextTaskStep(pack: { reading: unknown; listening: unknown; grammar: unknown }): TaskStep {
  if (!isPracticePiece(pack.reading)) return 'reading-story';
  if (!practiceHasQuiz(pack.reading)) return 'reading-quiz';
  if (!isPracticePiece(pack.listening)) return 'listening-story';
  if (!practiceHasQuiz(pack.listening)) return 'listening-quiz';
  if (listeningNeedsStoredAudio(pack.listening)) return 'listening-audio';
  if (!isGrammarPiece(pack.grammar)) return 'grammar';
  return 'done';
}

export function taskStepLabel(step: TaskStep): string {
  if (step === 'reading-story') return 'Preparing your reading...';
  if (step === 'reading-quiz') return 'Preparing the reading questions...';
  if (step === 'listening-story') return 'Preparing your listening...';
  if (step === 'listening-quiz') return 'Preparing the listening questions...';
  if (step === 'listening-audio') return 'Preparing the listening audio...';
  if (step === 'grammar') return 'Preparing your grammar...';
  return 'Your tasks are ready.';
}

export function taskBlockMessage(reason: TaskBlockReason): string {
  if (reason === 'pilot_expired') {
    return 'Saved lessons and progress are still available. New tasks stay paused. No payment was started.';
  }
  if (reason === 'missing') return 'Tasks are not available for this account yet.';
  return FREE_LIMIT_MESSAGE;
}

export type TaskEmailInput = {
  baseUrl: string;
  token: string;
  frequency: TaskFrequency;
  periodKey: string;
  /** Ready packs covered by this one daily message. */
  packCount?: number;
  vocabularyMode?: TaskVocabularyMode;
};

/** Approved Daily Challenge line in the pack reminder. Keep this wording. */
const DAILY_CHALLENGE_REMINDER = "Today's Daily Challenge is also open. Choose B1, B2, or C1. It has one reading, one listening, and one grammar part. You get one scored attempt. It renews at midnight in Madrid. The clock starts when you choose the level and does not reset if you refresh. Your percent, and a shorter time when percents tie, go on the scoreboard.";

/** Settings live on Tasks. Task packs only lists the generated packs. */
const TASK_PACKS_SETTINGS_NOTE = 'You can change your Task packs settings anytime on the Tasks page, such as your level, number of packs, topics, reading and listening formats, or email frequency.';

/** HTML and plain text for the pack reminder. The links open the packs, the Tasks settings, the Daily Challenge, and the way to turn reminders off. */
export function taskReminderMessage(input: TaskEmailInput): { subject: string; html: string; text: string } {
  const base = input.baseUrl.replace(/\/+$/, '');
  const openUrl = `${base}/task-packs`;
  const settingsUrl = `${base}/tasks`;
  const challengeUrl = `${base}/daily-challenge`;
  const offUrl = `${base}/api/tasks-unsubscribe?token=${encodeURIComponent(input.token)}`;
  const when = input.frequency === 'weekly' ? 'this week' : 'today';
  const count = input.packCount && input.packCount > 1 ? input.packCount : 1;
  const vocabLine = input.vocabularyMode === 'quiz'
    ? ' It also includes a vocabulary quiz when you have at least 4 saved words.'
    : input.vocabularyMode === 'flashcards'
      ? ' It also includes vocabulary flashcards when you have saved words.'
      : '';
  const summary = (count === 1
    ? `Your pack for ${when} is waiting. It has one reading exercise, one listening exercise, and one grammar exercise.`
    : `Your ${count} packs for ${when} are waiting. Each pack has one reading exercise, one listening exercise, and one grammar exercise.`) + vocabLine;
  const subject = 'Your English tasks are ready';
  const button = 'display:inline-block;background:#1d4ed8;color:#ffffff;text-decoration:none;font-weight:700;padding:12px 18px;border-radius:8px;';
  const settingsNoteHtml = TASK_PACKS_SETTINGS_NOTE.replace('the Tasks page', `the <a href="${settingsUrl}">Tasks page</a>`);
  const text = [
    `Your English tasks for ${when} are ready.`,
    summary,
    `${TASK_PACKS_SETTINGS_NOTE} ${settingsUrl}`,
    `Open Task packs: ${openUrl}`,
    DAILY_CHALLENGE_REMINDER,
    `Open Daily Challenge: ${challengeUrl}`,
    `Turn tasks off and stop these emails: ${offUrl}`,
  ].join('\n\n');
  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><title>${subject}</title></head>
<body style="margin:0;padding:24px;background:#f1f5f9;color:#0f172a;font-family:Georgia,serif;">
  <div style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:12px;padding:24px;">
    <p style="margin:0;font-size:20px;font-weight:700;">Daily English Test</p>
    <h1 style="margin:16px 0 8px;font-size:24px;">Your tasks are ready</h1>
    <p style="margin:0 0 12px;font-size:16px;line-height:1.5;">${summary}</p>
    <p style="margin:0 0 4px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:14px;line-height:1.5;color:#475569;">${settingsNoteHtml}</p>
    <p style="margin:16px 0 20px;"><a href="${openUrl}" style="${button}">Open Task packs</a></p>
    <p style="margin:0 0 12px;font-size:16px;line-height:1.5;">${DAILY_CHALLENGE_REMINDER}</p>
    <p style="margin:20px 0;"><a href="${challengeUrl}" style="${button}">Open Daily Challenge</a></p>
    <p style="margin:0;font-size:14px;line-height:1.5;color:#334155;">If you do not want these emails, <a href="${offUrl}">turn tasks off</a>. You can turn them on again from the Tasks page after you sign in.</p>
  </div>
</body>
</html>`;
  return { subject, html, text };
}

export function topicChoices() {
  return TOPICS.map((topic) => ({ value: topic.value, label: topic.label }));
}

export function unsubscribeResultHtml(state: 'ok' | 'invalid' | 'unavailable'): string {
  const title = state === 'ok' ? 'Tasks are off' : state === 'unavailable' ? 'Try again later' : 'This link is not valid';
  const body = state === 'ok'
    ? 'Tasks are turned off, and reminder emails will stop. You can turn them on again from the Tasks page after you sign in.'
    : state === 'unavailable'
      ? 'Tasks could not be changed just now. Open the link again in a few minutes.'
      : 'This link is not valid. Open Tasks after you sign in and turn them off there.';
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><title>${title}</title></head>
<body style="margin:0;padding:24px;background:#f1f5f9;color:#0f172a;font-family:Georgia,serif;">
  <div style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:12px;padding:24px;">
    <p style="margin:0;font-size:20px;font-weight:700;">Daily English Test</p>
    <h1 style="margin:16px 0 8px;font-size:24px;">${title}</h1>
    <p style="margin:0;font-size:16px;line-height:1.5;">${body}</p>
    <p style="margin:20px 0 0;"><a href="/tasks">Go to Tasks</a></p>
  </div>
</body>
</html>`;
}

export { WILDCARD_TOPIC };
