import { lemmaCandidates, normalizeLookupWord } from './dictionary.ts';

export type VocabSource = 'reading' | 'listening' | 'lookup' | '';

export type SavedWord = {
  id: string;
  term: string;
  meaning: string;
  example: string;
  /** Spanish for the word itself. Empty until the popup or a translation supplies it. */
  spanishTerm: string;
  /** Spanish for the saved meaning, including extra senses when they were translated together. */
  spanishMeaning: string;
  /** Spanish for the example sentence. Empty when the word has no example. */
  spanishExample: string;
  sourceType: VocabSource;
  lessonTitle: string;
  topic: string;
  level: string;
  createdAt: string;
  correctCount: number;
  wrongCount: number;
  /** ISO time of the latest quiz answer. Empty when the column is null or not migrated yet. */
  lastTestedAt?: string;
};

export type VocabSpanishText = {
  term: string;
  meaning: string;
  example: string;
};

export type VocabLessonContext = {
  signedIn: boolean;
  sourceType: 'reading' | 'listening' | 'lookup';
  lessonTitle: string;
  topic: string;
  level: string;
  story: string;
};

export type VocabQuizQuestion = {
  term: string;
  prompt: string;
  choices: string[];
  answer: string;
  /** One sentence from the saved meaning. Nothing is added that the word list does not say. */
  explanation: string;
};

export const VOCAB_QUIZ_MIN = 4;
export const VOCAB_QUIZ_COUNT = 10;

let lessonContext: VocabLessonContext | null = null;
const contextListeners = new Set<() => void>();
let signInHandler: (() => void) | null = null;

export function setVocabLessonContext(next: VocabLessonContext | null) {
  lessonContext = next;
  contextListeners.forEach((listener) => listener());
}

export function getVocabLessonContext(): VocabLessonContext | null {
  return lessonContext;
}

export function subscribeVocabContext(listener: () => void) {
  contextListeners.add(listener);
  return () => contextListeners.delete(listener);
}

export function setVocabSignInHandler(handler: (() => void) | null) {
  signInHandler = handler;
}

export function requestVocabSignIn() {
  signInHandler?.();
}

export function normalizeTerm(raw: string): string {
  return String(raw ?? '').replace(/\s+/g, ' ').trim().slice(0, 80);
}

export function termKey(raw: string): string {
  return normalizeTerm(raw).toLowerCase();
}

const VOCAB_SPANISH_CACHE_KEY = 'vocab-spanish-definitions';

/** Same definition keeps one Spanish line. A changed meaning is a different cache entry. */
export function vocabSpanishCacheKey(term: string, meaning: string): string {
  return `${termKey(term)}|${meaning.replace(/\s+/g, ' ').trim().slice(0, 180).toLowerCase()}`;
}

export function readCachedVocabSpanish(
  storage: Pick<Storage, 'getItem'>,
  term: string,
  meaning: string,
): string {
  try {
    const raw = JSON.parse(storage.getItem(VOCAB_SPANISH_CACHE_KEY) || '{}') as Record<string, unknown>;
    const value = raw[vocabSpanishCacheKey(term, meaning)];
    return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, 400) : '';
  } catch {
    return '';
  }
}

export function writeCachedVocabSpanish(
  storage: Pick<Storage, 'getItem' | 'setItem'>,
  term: string,
  meaning: string,
  spanish: string,
): void {
  const line = spanish.replace(/\s+/g, ' ').trim().slice(0, 400);
  if (!termKey(term) || !meaning.trim() || !line) return;
  let raw: Record<string, unknown> = {};
  try {
    raw = JSON.parse(storage.getItem(VOCAB_SPANISH_CACHE_KEY) || '{}') as Record<string, unknown>;
  } catch {
    raw = {};
  }
  raw[vocabSpanishCacheKey(term, meaning)] = line;
  storage.setItem(VOCAB_SPANISH_CACHE_KEY, JSON.stringify(raw));
}

/** Spellings that count as the same saved word: the word itself and its base forms. */
export function vocabMatchKeys(raw: string): string[] {
  const tokens = normalizeTerm(raw).toLowerCase().split(' ').filter(Boolean);
  if (!tokens.length) return [];
  const perToken = tokens.map((token) => {
    const surface = normalizeLookupWord(token);
    return surface ? [surface, ...lemmaCandidates(surface)] : [];
  });
  if (perToken.some((keys) => keys.length === 0)) {
    const direct = termKey(raw);
    return direct ? [direct] : [];
  }
  let phrases = [''];
  for (const keys of perToken) {
    const next: string[] = [];
    for (const phrase of phrases) {
      for (const key of keys) {
        next.push(phrase ? `${phrase} ${key}` : key);
        if (next.length >= 24) break;
      }
      if (next.length >= 24) break;
    }
    phrases = next;
  }
  const direct = termKey(raw);
  if (direct && !phrases.includes(direct)) phrases.unshift(direct);
  return phrases;
}

export function savedMatchKeys(terms: readonly string[]): Set<string> {
  const keys = new Set<string>();
  for (const term of terms) {
    for (const key of vocabMatchKeys(term)) keys.add(key);
  }
  return keys;
}

export function lessonWordSaved(savedKeys: ReadonlySet<string>, word: string): boolean {
  return vocabMatchKeys(word).some((key) => savedKeys.has(key));
}

/** Every stored term a lesson word already refers to. */
export function matchedSavedTerms(terms: readonly string[], word: string): string[] {
  const wanted = new Set(vocabMatchKeys(word));
  if (!wanted.size) return [];
  return terms.filter((term) => vocabMatchKeys(term).some((key) => wanted.has(key)));
}

/** The stored term a lesson word already refers to, if one is saved. */
export function matchedSavedTerm(terms: readonly string[], word: string): string | null {
  return matchedSavedTerms(terms, word)[0] ?? null;
}

export function sourceLabel(source: VocabSource): string {
  if (source === 'listening') return 'Listening';
  if (source === 'lookup') return 'From popup';
  if (source === 'reading') return 'Reading';
  return 'Lesson';
}

/** A sentence from the lesson that contains the word, when one exists. */
export function sentenceWith(text: string, term: string): string {
  const key = termKey(term);
  if (!key) return '';
  const flat = text.replace(/\s+/g, ' ').trim();
  if (!flat) return '';
  const sentences = flat.split(/(?<=[.!?])\s+/);
  const found = sentences.find((sentence) => sentence.toLowerCase().includes(key));
  return (found ?? '').slice(0, 240);
}

export function clipVocabSpanish(value: string, max: number): string {
  return value.replace(/\s+/g, ' ').trim().slice(0, max);
}

/** Fields that still need a translation. A blank English field is not a gap. */
export function vocabSpanishGaps(word: {
  term: string;
  meaning: string;
  example: string;
  spanishTerm: string;
  spanishMeaning: string;
  spanishExample: string;
}): Array<'term' | 'meaning' | 'example'> {
  const gaps: Array<'term' | 'meaning' | 'example'> = [];
  if (word.term.trim() && !word.spanishTerm.trim()) gaps.push('term');
  if (word.meaning.trim() && !word.spanishMeaning.trim()) gaps.push('meaning');
  if (word.example.trim() && !word.spanishExample.trim()) gaps.push('example');
  return gaps;
}

/**
 * Fill only the missing Spanish lines.
 * `translate` is the existing one-text Spanish path. A line already stored is not sent again.
 */
export async function fillVocabSpanish(
  word: {
    term: string;
    meaning: string;
    example: string;
    spanishTerm: string;
    spanishMeaning: string;
    spanishExample: string;
  },
  translate: (text: string) => Promise<string | null>,
): Promise<VocabSpanishText & { complete: boolean }> {
  const next: VocabSpanishText = {
    term: clipVocabSpanish(word.spanishTerm, 80),
    meaning: clipVocabSpanish(word.spanishMeaning, 400),
    example: clipVocabSpanish(word.spanishExample, 400),
  };
  const sources = { term: word.term, meaning: word.meaning, example: word.example } as const;
  const gaps = vocabSpanishGaps({
    term: word.term,
    meaning: word.meaning,
    example: word.example,
    spanishTerm: next.term,
    spanishMeaning: next.meaning,
    spanishExample: next.example,
  });
  await Promise.all(gaps.map(async (gap) => {
    const line = await translate(sources[gap]);
    if (!line) return;
    next[gap] = clipVocabSpanish(line, gap === 'term' ? 80 : 400);
  }));
  const complete = vocabSpanishGaps({
    term: word.term,
    meaning: word.meaning,
    example: word.example,
    spanishTerm: next.term,
    spanishMeaning: next.meaning,
    spanishExample: next.example,
  }).length === 0;
  return { ...next, complete };
}

/** The rows to show the moment a word is ticked or unticked, before the network answers. */
export function rowsWithSaved(
  rows: readonly SavedWord[],
  draft: {
    term: string;
    meaning: string;
    example: string;
    spanishTerm?: string;
    spanishMeaning?: string;
    spanishExample?: string;
    sourceType: VocabSource;
    lessonTitle: string;
    topic: string;
    level: string;
  },
  saved: boolean,
): SavedWord[] {
  const term = normalizeTerm(draft.term);
  const key = termKey(term);
  const rest = rows.filter((row) => termKey(row.term) !== key);
  if (!saved || !key) return rest;
  const existing = rows.find((row) => termKey(row.term) === key);
  return [{
    id: existing?.id || '',
    term,
    meaning: draft.meaning.replace(/\s+/g, ' ').trim().slice(0, 400),
    example: draft.example.replace(/\s+/g, ' ').trim().slice(0, 240),
    spanishTerm: clipVocabSpanish(draft.spanishTerm || existing?.spanishTerm || '', 80),
    spanishMeaning: clipVocabSpanish(draft.spanishMeaning || existing?.spanishMeaning || '', 400),
    spanishExample: clipVocabSpanish(draft.spanishExample || existing?.spanishExample || '', 400),
    sourceType: draft.sourceType || existing?.sourceType || '',
    lessonTitle: draft.lessonTitle.slice(0, 120),
    topic: draft.topic.slice(0, 80),
    level: draft.level.slice(0, 40),
    createdAt: existing?.createdAt || '',
    correctCount: existing?.correctCount || 0,
    wrongCount: existing?.wrongCount || 0,
    lastTestedAt: existing?.lastTestedAt || '',
  }, ...rest];
}

/** One card per saved term, matching the list. A later copy of the same word is not counted again. */
export function uniqueSavedWords(items: readonly SavedWord[]): SavedWord[] {
  const seen = new Set<string>();
  const kept: SavedWord[] = [];
  for (const item of items) {
    const key = termKey(item.term);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    kept.push(item);
  }
  return kept;
}

export function filterVocabulary(items: readonly SavedWord[], query: string, source: 'all' | VocabSource): SavedWord[] {
  const needle = query.trim().toLowerCase();
  return items.filter((item) => {
    if (source !== 'all' && item.sourceType !== source) return false;
    if (!needle) return true;
    return [item.term, item.meaning, item.example, item.lessonTitle, item.topic, item.level]
      .join(' ')
      .toLowerCase()
      .includes(needle);
  });
}

function rollIndex(length: number, random: () => number): number {
  const roll = random();
  const safe = Number.isFinite(roll) ? roll : 0;
  return Math.min(length - 1, Math.max(0, Math.floor(safe * length)));
}

export function shuffleItems<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = rollIndex(index + 1, random);
    const current = copy[index];
    copy[index] = copy[swap];
    copy[swap] = current;
  }
  return copy;
}

/** First sentence of the first saved sense, so a quiz line stays short and does not mix meanings. */
export function vocabSense(meaning: string): string {
  const first = (meaning.split(' · ')[0] ?? meaning).replace(/\s+/g, ' ').trim();
  const cleaned = first.replace(/\s+([.!?])/g, '$1');
  return (cleaned.split(/(?<=[.!?])\s+/)[0] ?? cleaned).trim();
}

const FLASHCARD_GLOSS_WORDS = 8;
const FLASHCARD_GLOSS_LONG = 16;

const GLOSS_RELATIVES = new Set(['which', 'that', 'who', 'whom', 'whose']);
const GLOSS_PREPOSITIONS = new Set([
  'of', 'to', 'for', 'with', 'in', 'on', 'at', 'by', 'from', 'into', 'over', 'under', 'about',
  'through', 'without', 'within', 'between', 'among', 'upon', 'onto', 'off', 'across', 'around',
  'after', 'before', 'during', 'via', 'per', 'like', 'as', 'than', 'against', 'toward', 'towards',
  'along', 'near', 'inside', 'outside', 'except',
]);
const GLOSS_CONJUNCTIONS = new Set(['and', 'or', 'but', 'nor']);
const GLOSS_ARTICLES = new Set(['a', 'an', 'the']);
const GLOSS_DANGLING = new Set(['one', 'two', 'three', 'both', 'few', 'several', 'many', 'such']);
const GLOSS_PARTICIPLES = new Set([
  'made', 'used', 'designed', 'intended', 'meant', 'called', 'known', 'built', 'worn', 'equipped',
  'fitted', 'composed', 'consisting', 'containing', 'located', 'based', 'attached', 'filled',
  'covered', 'related', 'connected', 'considered', 'regarded', 'played', 'formed', 'shaped',
  'held', 'kept', 'taken', 'given', 'found', 'including', 'having', 'carrying', 'holding',
  'flowing', 'using', 'making', 'serving', 'providing', 'allowing', 'showing', 'representing',
  'created', 'produced', 'painted', 'drawn', 'published', 'invented', 'developed', 'prepared',
  'placed', 'offered', 'required', 'needed', 'provided', 'performed', 'owned', 'stored', 'grown',
]);
const GLOSS_INTENSIFIERS = new Set(['well', 'very', 'more', 'most', 'so', 'too', 'quite', 'rather', 'really']);

function glossToken(word: string): string {
  return word.toLowerCase().replace(/^[^a-z0-9]+|[^a-z0-9]+$/gi, '');
}

function glossWordsOf(meaning: string): string[] {
  const sense = vocabSense(meaning).replace(/[.!?]+$/g, '').replace(/\s+/g, ' ').trim();
  if (!sense) return [];
  const clause = (sense.split(/[,;:]/)[0] ?? sense).trim();
  const words = clause.split(/\s+/).filter(Boolean);
  return words.length >= 2 ? words : sense.split(/\s+/).filter(Boolean);
}

function glossDangling(word: string): boolean {
  const token = glossToken(word);
  return !token
    || GLOSS_ARTICLES.has(token)
    || GLOSS_PREPOSITIONS.has(token)
    || GLOSS_CONJUNCTIONS.has(token)
    || GLOSS_RELATIVES.has(token)
    || GLOSS_DANGLING.has(token)
    || GLOSS_PARTICIPLES.has(token);
}

function glossHardStop(word: string, next: string | undefined): boolean {
  const token = glossToken(word);
  if (GLOSS_RELATIVES.has(token) || GLOSS_PARTICIPLES.has(token)) return true;
  const follower = glossToken(next ?? '');
  return token.length >= 5 && token.endsWith('ed') && GLOSS_PREPOSITIONS.has(follower);
}

function glossSoftBoundary(word: string): boolean {
  const token = glossToken(word);
  return GLOSS_PREPOSITIONS.has(token) || GLOSS_CONJUNCTIONS.has(token);
}

function glossCleanEnd(words: readonly string[], end: number): boolean {
  return end >= 2 && end <= words.length && !glossDangling(words[end - 1] ?? '');
}

/** Longest complete prefix of at most `maxWords`, ending at a phrase boundary. */
function glossPrefix(words: readonly string[], maxWords: number): number {
  let best = 0;
  const limit = Math.min(maxWords, words.length);
  for (let end = 2; end <= limit; end += 1) {
    const atEnd = end === words.length;
    const boundary = atEnd || glossSoftBoundary(words[end] ?? '');
    if (boundary && glossCleanEnd(words, end)) best = end;
  }
  return best;
}

/** A short English gloss cut from the saved definition. It does not add new words. */
export function flashcardGloss(meaning: string): string {
  const words = glossWordsOf(meaning);
  if (!words.length) return '';
  if (words.length === 1) return words[0] ?? '';

  for (let index = 1; index < words.length; index += 1) {
    if (!glossHardStop(words[index] ?? '', words[index + 1])) continue;
    const previous = glossToken(words[index - 1] ?? '');
    if (GLOSS_INTENSIFIERS.has(previous) || previous.endsWith('ly')) continue;
    if (glossCleanEnd(words, index)) return words.slice(0, index).join(' ');
  }

  const within = glossPrefix(words, FLASHCARD_GLOSS_WORDS);
  if (within) return words.slice(0, within).join(' ');

  if (words.length <= FLASHCARD_GLOSS_LONG && glossCleanEnd(words, words.length)) return words.join(' ');
  const longer = glossPrefix(words, FLASHCARD_GLOSS_LONG);
  if (longer) return words.slice(0, longer).join(' ');

  let end = Math.min(words.length, FLASHCARD_GLOSS_LONG);
  while (end > 1 && !glossCleanEnd(words, end)) end -= 1;
  return words.slice(0, Math.max(end, 1)).join(' ');
}

function glossWordCount(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

/** Drop a trailing prepositional phrase when that keeps the three choices a similar length. */
function glossesOfSimilarLength(texts: readonly string[]): string[] {
  const counts = texts.map(glossWordCount);
  const shortest = Math.min(...counts);
  const high = shortest + 2;
  if (Math.max(...counts) <= high) return [...texts];
  return texts.map((text) => {
    const words = text.split(/\s+/).filter(Boolean);
    if (words.length <= high) return text;
    let best = 0;
    const limit = Math.min(high, words.length);
    for (let end = 2; end <= limit; end += 1) {
      const nextIsPreposition = GLOSS_PREPOSITIONS.has(glossToken(words[end] ?? ''));
      if (nextIsPreposition && glossCleanEnd(words, end)) best = end;
    }
    if (best < shortest) return text;
    return words.slice(0, best).join(' ');
  });
}

/** Up to three short meaning choices. Distractors come from the learner's other saved words. */
export function flashcardMeaningChoices(card: SavedWord, others: readonly SavedWord[], random: () => number = Math.random): { text: string; correct: boolean }[] {
  const answer = flashcardGloss(card.meaning);
  if (!answer) return [];
  const seen = new Set([answer.toLowerCase()]);
  const pool: string[] = [];
  for (const other of others) {
    if (termKey(other.term) === termKey(card.term)) continue;
    const text = flashcardGloss(other.meaning);
    const key = text.toLowerCase();
    if (!text || seen.has(key)) continue;
    seen.add(key);
    pool.push(text);
  }
  if (!pool.length) return [];
  const answerWords = glossWordCount(answer);
  const ranked = [...pool].sort((left, right) => (
    Math.abs(glossWordCount(left) - answerWords) - Math.abs(glossWordCount(right) - answerWords)
    || left.localeCompare(right)
  ));
  const picked = ranked.slice(0, 2);
  const unique: { text: string; correct: boolean }[] = [];
  const keys = new Set<string>();
  glossesOfSimilarLength([answer, ...picked]).forEach((text, index) => {
    const key = text.toLowerCase();
    if (!text || keys.has(key)) return;
    keys.add(key);
    unique.push({ text, correct: index === 0 });
  });
  if (!unique.some((choice) => choice.correct) || unique.length < 2) return [];
  return shuffleItems(unique, random);
}

/** A short reason that only restates the saved meaning. */
export function vocabQuizWhy(term: string, meaning: string, askMeaning: boolean): string {
  const sense = vocabSense(meaning).replace(/[.!?]+$/, '');
  if (!term.trim() || !sense) return '';
  return askMeaning
    ? `“${term}” means ${sense}.`
    : `“${sense}” is the meaning of “${term}”.`;
}

export type PracticeSize = 'last10' | 'half' | 'all';

export type PracticeOffer = {
  id: PracticeSize;
  label: string;
  spanish: string;
  count: number;
  /** Same words as another offer, so the button is not shown. */
  hidden: boolean;
  /** Shown, but a quiz cannot start because the set is under VOCAB_QUIZ_MIN. */
  disabled: boolean;
};

function newestFirst(items: readonly SavedWord[]): SavedWord[] {
  return [...items].sort((left, right) => (right.createdAt || '').localeCompare(left.createdAt || '') || left.term.localeCompare(right.term));
}

function sameWords(left: readonly SavedWord[], right: readonly SavedWord[]): boolean {
  if (left.length !== right.length) return false;
  const keys = new Set(right.map((item) => termKey(item.term)));
  return left.every((item) => keys.has(termKey(item.term)));
}

/** Flashcards use every word passed in. A quiz uses words that have a meaning. The caller applies the source filter. */
export function practicePool(items: readonly SavedWord[], kind: 'cards' | 'quiz'): SavedWord[] {
  const pool = kind === 'quiz' ? items.filter((item) => item.meaning.trim()) : [...items];
  return newestFirst(pool);
}

/** A round is a new shuffle of at most 10 words from the pool. A smaller pool is used whole. */
export function practiceRound<T>(items: readonly T[], random: () => number = Math.random, limit = VOCAB_QUIZ_COUNT): T[] {
  if (!items.length) return [];
  const size = Math.max(0, Math.min(limit, items.length));
  return shuffleItems(items, random).slice(0, size);
}

/** Last 10 is the newest min(10, n). Half is the newest ceil(n/2), at least 1. All is the whole pool. */
export function practiceSlice(items: readonly SavedWord[], size: PracticeSize): SavedWord[] {
  const newest = newestFirst(items);
  if (!newest.length) return [];
  if (size === 'all') return newest;
  if (size === 'half') return newest.slice(0, Math.max(1, Math.ceil(newest.length / 2)));
  return newest.slice(0, Math.min(10, newest.length));
}

export function practiceOffers(items: readonly SavedWord[], kind: 'cards' | 'quiz'): PracticeOffer[] {
  const pool = practicePool(items, kind);
  const sets = {
    last10: practiceSlice(pool, 'last10'),
    half: practiceSlice(pool, 'half'),
    all: practiceSlice(pool, 'all'),
  };
  const count = pool.length;
  const lastLabel = count < 10 ? `Last ${count} added` : 'Last 10 added';
  const lastSpanish = count < 10 ? `Las ${count} últimas` : 'Las 10 últimas';
  const offers: PracticeOffer[] = [
    { id: 'last10', label: lastLabel, spanish: lastSpanish, count: sets.last10.length, hidden: false, disabled: false },
    { id: 'half', label: 'Half of my saved words', spanish: 'La mitad de mis palabras', count: sets.half.length, hidden: false, disabled: false },
    { id: 'all', label: 'All', spanish: 'Todas', count: sets.all.length, hidden: false, disabled: false },
  ];
  const rank: Record<PracticeSize, number> = { last10: 0, all: 1, half: 2 };
  for (const offer of offers) {
    const words = sets[offer.id];
    offer.hidden = offers.some((other) => other.id !== offer.id && rank[other.id] < rank[offer.id] && sameWords(words, sets[other.id]));
    offer.disabled = kind === 'quiz' && words.length < VOCAB_QUIZ_MIN;
  }
  return offers;
}

const TESTED_KEY = 'vocab-tested-at';

type TestedStore = {
  getItem(key: string): string | null;
  setItem?(key: string, value: string): void;
};

function testedStorageKey(userId: string): string {
  return `${TESTED_KEY}:${userId}`;
}

/** Silent fallback while last_tested_at is not on saved_vocabulary yet. */
export function readVocabTestedAt(store: TestedStore | null, userId: string): Record<string, string> {
  if (!store || !userId) return {};
  try {
    const parsed = JSON.parse(store.getItem(testedStorageKey(userId)) || '{}') as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    const times: Record<string, string> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === 'string' && value) times[key] = value;
    }
    return times;
  } catch {
    return {};
  }
}

export function rememberVocabTested(store: TestedStore | null, userId: string, term: string, at = new Date().toISOString()): void {
  if (!store?.setItem || !userId || !termKey(term)) return;
  const next = { ...readVocabTestedAt(store, userId), [termKey(term)]: at };
  try {
    store.setItem(testedStorageKey(userId), JSON.stringify(next));
  } catch {
    /* storage can be blocked */
  }
}

/** Newest last_tested_at first. Words with no time are last, then newest created_at. */
export function sortVocabStats(items: readonly SavedWord[]): SavedWord[] {
  const tested = (item: SavedWord) => item.lastTestedAt || '';
  return [...items].sort((left, right) => {
    const leftTime = tested(left);
    const rightTime = tested(right);
    if (leftTime !== rightTime) {
      if (!leftTime) return 1;
      if (!rightTime) return -1;
      return rightTime.localeCompare(leftTime);
    }
    return (right.createdAt || '').localeCompare(left.createdAt || '') || left.term.localeCompare(right.term);
  });
}

/** Multiple choice from saved words only. Returns null until there are 4 words with a meaning.
 * `limit` keeps task packs at VOCAB_QUIZ_COUNT. Vocabulary builder passes the chosen set size. */
export function buildVocabQuiz(items: readonly SavedWord[], random: () => number = Math.random, limit = VOCAB_QUIZ_COUNT): VocabQuizQuestion[] | null {
  const usable = items.filter((item) => termKey(item.term) && item.meaning.trim());
  if (usable.length < VOCAB_QUIZ_MIN) return null;
  const chosen = shuffleItems(usable, random).slice(0, Math.max(0, Math.min(limit, usable.length)));
  return chosen.map((item, index) => {
    const askMeaning = index % 2 === 0;
    const meaning = vocabSense(item.meaning);
    const answer = askMeaning ? meaning : item.term;
    const distractors = shuffleItems(usable.filter((other) => termKey(other.term) !== termKey(item.term)), random)
      .map((other) => (askMeaning ? vocabSense(other.meaning) : other.term))
      .filter((value, valueIndex, list) => value && value.toLowerCase() !== answer.toLowerCase() && list.findIndex((entry) => entry.toLowerCase() === value.toLowerCase()) === valueIndex)
      .slice(0, 3);
    return {
      term: item.term,
      prompt: askMeaning ? `What does “${item.term}” mean?` : `Which word means “${meaning}”?`,
      choices: shuffleItems([answer, ...distractors], random),
      answer,
      explanation: vocabQuizWhy(item.term, item.meaning, askMeaning),
    };
  });
}
