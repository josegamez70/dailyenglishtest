import { lessonBandName } from './constants.ts';
import { readingBankProblems, readingCatalogTopics, type ReadingBankPiece } from './exerciseBank.ts';
import { countWords } from './lessonUtils.ts';
import { readingChallengeSlice } from './dailyChallenge.ts';
import { shiftMadridDay } from './tasks.ts';

export const CHALLENGE_FRESH_DAYS = 60;
export const CHALLENGE_FRESH_ATTEMPTS = 3;

/**
 * Length of the two paragraphs learners used to read.
 * Measured from the bank slices served 14 Nov–4 Dec 2026:
 * B1 159–186, B2 183–258, C1 mostly 213–237.
 */
export const CHALLENGE_READING_WORDS: Record<'B1' | 'B2' | 'C1', [number, number]> = {
  B1: [150, 190],
  B2: [180, 260],
  C1: [200, 250],
};

export type FreshReading = {
  title: string;
  topicValue: string;
  topicLabel: string;
  story: string;
  quiz: ReadingBankPiece['quiz'];
  vocabulary: { word: string; definition: string }[];
};

export function freshKey(value: string): string {
  return value.replace(/\s+/g, ' ').trim().toLowerCase();
}

/** A catalog topic that has not been used in the recent window. `fresh` is false when every topic was already used. */
export function freshTopic(
  day: string,
  level: string,
  recentTopics: readonly string[],
): { value: string; label: string; fresh: boolean } {
  const catalog = readingCatalogTopics();
  const used = new Set(recentTopics.map(freshKey).filter(Boolean));
  const open = catalog.filter((topic) => !used.has(freshKey(topic.value)) && !used.has(freshKey(topic.label)));
  const pool = open.length ? open : catalog;
  let mix = 0;
  for (const char of `${day}|${level}`) mix = (mix * 33 + char.charCodeAt(0)) >>> 0;
  const topic = pool[mix % pool.length] ?? catalog[0];
  return { ...topic, fresh: open.length > 0 };
}

export function freshWindow(day: string): string[] {
  const days: string[] = [];
  for (let back = 1; back <= CHALLENGE_FRESH_DAYS; back += 1) days.push(shiftMadridDay(day, -back));
  return days;
}

/** A few words outside the asked-for band still counts. The model often overshoots a narrow C1 band. */
export function readingWordSlack(level: 'B1' | 'B2' | 'C1'): [number, number] {
  const [low, high] = CHALLENGE_READING_WORDS[level];
  return [Math.max(80, low - 20), high + 40];
}

/** How far a fallback story sits from the length learners usually read. In the band, this is 0. */
export function readingBandDistance(level: 'B1' | 'B2' | 'C1', words: number): number {
  const [low, high] = CHALLENGE_READING_WORDS[level];
  if (words < low) return low - words;
  if (words > high) return words - high;
  return 0;
}

/** Keep slices inside the slack band. If none fit, keep only the closest length. */
export function preferReadingBand<T>(level: 'B1' | 'B2' | 'C1', items: readonly { item: T; words: number }[]): T[] {
  if (!items.length) return [];
  const [low, high] = readingWordSlack(level);
  const inBand = items.filter((item) => item.words >= low && item.words <= high);
  if (inBand.length) return inBand.map((item) => item.item);
  const best = Math.min(...items.map((item) => readingBandDistance(level, item.words)));
  return items.filter((item) => readingBandDistance(level, item.words) === best).map((item) => item.item);
}

export function challengeReadingProblems(
  piece: ReadingBankPiece,
  recent: { titles: readonly string[]; topics: readonly string[] },
  options?: { allowRepeatTopic?: boolean },
): string[] {
  const problems = readingBankProblems(piece).filter((item) => !item.startsWith('words '));
  const words = countWords(piece.story);
  const [low, high] = readingWordSlack(piece.level === 'B2' || piece.level === 'C1' ? piece.level : 'B1');
  if (words < low || words > high) problems.push(`words ${words}`);
  const paragraphs = piece.story.split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean);
  if (paragraphs.length !== 2) problems.push('paragraphs');
  const slice = readingChallengeSlice(piece.story, piece.quiz);
  if (!slice) problems.push('two paragraphs');
  const title = freshKey(piece.title);
  if (recent.titles.some((item) => freshKey(item) === title)) problems.push('repeat title');
  const topicLabel = readingCatalogTopics().find((item) => item.value === piece.topic)?.label ?? piece.topic;
  const topicKeys = new Set([freshKey(piece.topic), freshKey(topicLabel)]);
  if (!options?.allowRepeatTopic && recent.topics.some((item) => topicKeys.has(freshKey(item)))) problems.push('repeat topic');
  return problems;
}

function text(value: unknown, max: number): string {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '';
}

function plain(value: string): string {
  return value.replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/\u00a0/g, ' ');
}

function tidyStory(story: string): string {
  const clean = plain(story).replace(/\r\n/g, '\n').trim();
  const parts = clean
    .split(/\n\s*\n/)
    .map((part) => part.replace(/[ \t]+/g, ' ').replace(/ *\n */g, ' ').trim())
    .filter(Boolean);
  return parts.join('\n\n');
}

/** The challenge shows two paragraphs. A draft with another shape is split into two by its sentences. */
export function twoParagraphStory(story: string): string {
  const clean = tidyStory(story);
  const parts = clean.split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean);
  if (parts.length === 2) return clean;
  const sentences = clean.replace(/\n+/g, ' ').split(/(?<=[.!?])\s+/).map((item) => item.trim()).filter(Boolean);
  if (sentences.length < 4) return clean;
  const mid = Math.ceil(sentences.length / 2);
  return `${sentences.slice(0, mid).join(' ')}\n\n${sentences.slice(mid).join(' ')}`;
}

function looseSentence(value: string): string {
  return value.replace(/\s+/g, ' ').trim().replace(/[.!?]+$/g, '').toLowerCase();
}

/** Pull supporting sentences and answers onto the story so a near miss still counts. */
export function fitFreshPiece(piece: ReadingBankPiece): ReadingBankPiece {
  const story = twoParagraphStory(piece.story);
  const sentences = story.split(/(?<=[.!?])\s+/).map((item) => item.trim()).filter(Boolean);
  const quiz = piece.quiz.map((item) => {
    const options = item.options.map((option) => option.replace(/\s+/g, ' ').trim());
    let correct = item.correctAnswer.replace(/\s+/g, ' ').trim();
    const same = options.find((option) => option.toLowerCase() === correct.toLowerCase());
    if (same) correct = same;
    let support = plain(item.supportingSentence).replace(/\s+/g, ' ').trim();
    if (!sentences.includes(support)) {
      const key = looseSentence(support);
      const found = key ? sentences.find((sentence) => looseSentence(sentence) === key) : undefined;
      if (found) support = found;
    }
    return {
      ...item,
      options,
      correctAnswer: correct,
      supportingSentence: support,
      question: item.question.replace(/\s+/g, ' ').trim(),
      explanation: item.explanation.replace(/\s+/g, ' ').trim(),
    };
  });
  const storyLower = story.toLowerCase();
  const vocabulary = piece.vocabulary
    .map((item) => ({
      word: item.word.replace(/\s+/g, ' ').trim(),
      definition: item.definition.replace(/\s+/g, ' ').trim(),
    }))
    .filter((item) => item.word && storyLower.includes(item.word.toLowerCase()));
  return {
    ...piece,
    story,
    quiz,
    vocabulary: vocabulary.length >= 6 ? vocabulary.slice(0, 6) : piece.vocabulary,
  };
}

export function parseFreshReading(raw: string, level: 'B1' | 'B2' | 'C1', topic: { value: string; label: string }): ReadingBankPiece | null {
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw.slice(start, end + 1));
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== 'object') return null;
  const record = parsed as Record<string, unknown>;
  const story = typeof record.story === 'string' ? record.story.trim() : '';
  const title = text(record.title, 80);
  if (!story || !title) return null;
  const vocabulary = Array.isArray(record.vocabulary)
    ? record.vocabulary.flatMap((item) => {
      if (!item || typeof item !== 'object') return [];
      const row = item as Record<string, unknown>;
      const word = text(row.word, 40);
      const definition = text(row.definition, 160);
      return word && definition ? [{ word, definition }] : [];
    }).slice(0, 8)
    : [];
  if (!Array.isArray(record.quiz)) return null;
  const quiz = record.quiz.slice(0, 5).flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const row = item as Record<string, unknown>;
    const options = Array.isArray(row.options) ? row.options.map((option) => text(option, 160)).filter(Boolean).slice(0, 4) : [];
    return [{
      question: text(row.question, 240),
      options,
      correctAnswer: text(row.correctAnswer ?? row.correct_answer ?? row.answer, 160),
      explanation: text(row.explanation, 240),
      supportingSentence: text(row.supportingSentence ?? row.supporting_sentence, 400),
    }];
  });
  return fitFreshPiece({ level, topic: topic.value, title, story, vocabulary, quiz });
}

export function freshReadingPrompt(input: {
  level: 'B1' | 'B2' | 'C1';
  topic: { value: string; label: string };
  avoidTitles: readonly string[];
  problems?: readonly string[];
}): string {
  const [low, high] = CHALLENGE_READING_WORDS[input.level];
  const sentences = input.level === 'B1' ? 8 : 10;
  const avoided = input.avoidTitles.map(freshKey).filter(Boolean).slice(0, 40).join('; ');
  const fix = input.problems?.length ? `Fix these problems from the previous draft: ${input.problems.slice(0, 8).join('; ')}.` : '';
  return [
    `Write one new English reading for Daily English Test.`,
    `Level: ${lessonBandName(input.level)} (${input.level}).`,
    `Topic: ${input.topic.label}.`,
    `The story is exactly two paragraphs, separated by one blank line, and no other blank line.`,
    `Write ${sentences} sentences in all, about ${Math.round((low + high) / 2 / sentences)} words each, so the total is ${low} to ${high} words.`,
    `End every sentence with a period. Do not use quotation marks.`,
    `Then write exactly 5 multiple-choice questions. Each question is at least 12 characters.`,
    `Each supportingSentence is one complete sentence copied from the story, including the final period. Do not paraphrase. All 5 questions must be answerable from those two paragraphs alone.`,
    `Each question has exactly 4 different options. correctAnswer is copied from those options.`,
    `explanation is one short sentence, under 20 words.`,
    `Include exactly 6 vocabulary items. Copy each word from the story. Do not change singular or plural.`,
    `The title is 8 to 80 characters.`,
    avoided ? `Do not reuse these titles: ${avoided}.` : '',
    `Return only JSON with keys title, story, vocabulary, quiz.`,
    `vocabulary items have word and definition. quiz items have question, options, correctAnswer, explanation, supportingSentence.`,
    fix,
  ].filter(Boolean).join('\n');
}

export function wordsInRange(level: 'B1' | 'B2' | 'C1', story: string): boolean {
  const words = countWords(story);
  const [low, high] = CHALLENGE_READING_WORDS[level];
  return words >= low && words <= high;
}
