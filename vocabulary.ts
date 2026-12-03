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
  }, ...rest];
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

/** A short reason that only restates the saved meaning. */
export function vocabQuizWhy(term: string, meaning: string, askMeaning: boolean): string {
  const sense = vocabSense(meaning).replace(/[.!?]+$/, '');
  if (!term.trim() || !sense) return '';
  return askMeaning
    ? `“${term}” means ${sense}.`
    : `“${sense}” is the meaning of “${term}”.`;
}

/** Multiple choice from saved words only. Returns null until there are 4 words with a meaning. */
export function buildVocabQuiz(items: readonly SavedWord[], random: () => number = Math.random): VocabQuizQuestion[] | null {
  const usable = items.filter((item) => termKey(item.term) && item.meaning.trim());
  if (usable.length < VOCAB_QUIZ_MIN) return null;
  const chosen = shuffleItems(usable, random).slice(0, Math.min(VOCAB_QUIZ_COUNT, usable.length));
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
