import {
  CHALLENGE_FRESH_ATTEMPTS,
  challengeReadingProblems,
  freshReadingPrompt,
  parseFreshReading,
  type FreshReading,
} from './challengeFresh.ts';
import { readingChallengeSlice } from './dailyChallenge.ts';
import { readingCatalogTopics, type ReadingBankPiece } from './exerciseBank.ts';

export type GeneratedReading = FreshReading;

function labelFor(value: string): string {
  return readingCatalogTopics().find((topic) => topic.value === value)?.label ?? value;
}

function publish(piece: ReadingBankPiece): GeneratedReading | null {
  const slice = readingChallengeSlice(piece.story, piece.quiz);
  if (!slice) return null;
  return {
    title: piece.title.trim(),
    topicValue: piece.topic,
    topicLabel: labelFor(piece.topic),
    story: slice.story,
    quiz: slice.quiz,
    vocabulary: piece.vocabulary,
  };
}

/** Up to three model calls. The caller supplies the model so tests can fake it. */
export async function generateDailyReading(input: {
  level: 'B1' | 'B2' | 'C1';
  topic: { value: string; label: string };
  avoidTitles: readonly string[];
  avoidTopics: readonly string[];
  complete: (prompt: string) => Promise<string>;
  attempts?: number;
}): Promise<{ ok: true; reading: GeneratedReading } | { ok: false; problems: string[] }> {
  const attempts = input.attempts ?? CHALLENGE_FRESH_ATTEMPTS;
  let problems: string[] = [];
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    let raw = '';
    try {
      raw = await input.complete(freshReadingPrompt({
        level: input.level,
        topic: input.topic,
        avoidTitles: input.avoidTitles,
        problems,
      }));
    } catch {
      problems = ['model'];
      continue;
    }
    const piece = parseFreshReading(raw, input.level, input.topic);
    if (!piece) {
      problems = ['json'];
      continue;
    }
    problems = challengeReadingProblems(piece, { titles: input.avoidTitles, topics: input.avoidTopics });
    if (problems.length) continue;
    const reading = publish(piece);
    if (!reading) {
      problems = ['two paragraphs'];
      continue;
    }
    return { ok: true, reading };
  }
  return { ok: false, problems };
}
