import { lessonBandName } from './constants.ts';
import { readingBankProblems, readingCatalogTopics, type ReadingBankPiece } from './exerciseBank.ts';
import { countWords } from './lessonUtils.ts';
import { readingChallengeSlice } from './dailyChallenge.ts';
import { shiftMadridDay } from './tasks.ts';

export const CHALLENGE_FRESH_DAYS = 60;
export const CHALLENGE_FRESH_ATTEMPTS = 3;

const WORDS: Record<'B1' | 'B2' | 'C1', [number, number]> = {
  B1: [200, 250],
  B2: [300, 350],
  C1: [400, 450],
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

/** A catalog topic that has not been used in the recent window. */
export function freshTopic(
  day: string,
  level: string,
  recentTopics: readonly string[],
): { value: string; label: string } {
  const catalog = readingCatalogTopics();
  const used = new Set(recentTopics.map(freshKey).filter(Boolean));
  const open = catalog.filter((topic) => !used.has(freshKey(topic.value)) && !used.has(freshKey(topic.label)));
  const pool = open.length ? open : catalog;
  let mix = 0;
  for (const char of `${day}|${level}`) mix = (mix * 33 + char.charCodeAt(0)) >>> 0;
  return pool[mix % pool.length] ?? catalog[0];
}

export function freshWindow(day: string): string[] {
  const days: string[] = [];
  for (let back = 1; back <= CHALLENGE_FRESH_DAYS; back += 1) days.push(shiftMadridDay(day, -back));
  return days;
}

export function challengeReadingProblems(
  piece: ReadingBankPiece,
  recent: { titles: readonly string[]; topics: readonly string[] },
): string[] {
  const problems = readingBankProblems(piece);
  const paragraphs = piece.story.split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean);
  if (paragraphs.length !== 2) problems.push('paragraphs');
  const slice = readingChallengeSlice(piece.story, piece.quiz);
  if (!slice) problems.push('two paragraphs');
  const title = freshKey(piece.title);
  if (recent.titles.some((item) => freshKey(item) === title)) problems.push('repeat title');
  const topicLabel = readingCatalogTopics().find((item) => item.value === piece.topic)?.label ?? piece.topic;
  const topicKeys = new Set([freshKey(piece.topic), freshKey(topicLabel)]);
  if (recent.topics.some((item) => topicKeys.has(freshKey(item)))) problems.push('repeat topic');
  return problems;
}

function text(value: unknown, max: number): string {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '';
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
      correctAnswer: text(row.correctAnswer, 160),
      explanation: text(row.explanation, 400),
      supportingSentence: text(row.supportingSentence, 400),
    }];
  });
  return { level, topic: topic.value, title, story, vocabulary, quiz };
}

export function freshReadingPrompt(input: {
  level: 'B1' | 'B2' | 'C1';
  topic: { value: string; label: string };
  avoidTitles: readonly string[];
  problems?: readonly string[];
}): string {
  const [low, high] = WORDS[input.level];
  const avoided = input.avoidTitles.map(freshKey).filter(Boolean).slice(0, 40).join('; ');
  const fix = input.problems?.length ? `\nFix these problems: ${input.problems.slice(0, 8).join('; ')}.` : '';
  return [
    `Write one new English reading for Daily English Test.`,
    `Level: ${lessonBandName(input.level)} (${input.level}).`,
    `Topic: ${input.topic.label}.`,
    `The story must be ${low} to ${high} words and exactly two paragraphs, separated by one blank line.`,
    `Then write exactly 5 multiple-choice questions.`,
    `Each supportingSentence must be one complete sentence copied from the story, ending with a period, and all 5 sentences must come from those two paragraphs.`,
    `Each question has exactly 4 different options, and correctAnswer is one of them.`,
    `Include 6 vocabulary items whose word appears in the story.`,
    avoided ? `Do not reuse these titles: ${avoided}.` : '',
    `Return only JSON with keys title, story, vocabulary, quiz.`,
    `vocabulary items have word and definition. quiz items have question, options, correctAnswer, explanation, supportingSentence.`,
    fix,
  ].filter(Boolean).join('\n');
}

export function wordsInRange(level: 'B1' | 'B2' | 'C1', story: string): boolean {
  const words = countWords(story);
  const [low, high] = WORDS[level];
  return words >= low && words <= high;
}
