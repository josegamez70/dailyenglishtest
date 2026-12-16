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

export type ReadingAttempt = {
  attempt: number;
  ok: boolean;
  problems: string[];
};

function modelProblem(error: unknown): string {
  const message = error instanceof Error ? error.message : '';
  if (/deadline/i.test(message)) return 'deadline';
  if (/too long|CLIENT_TIMEOUT|504/i.test(message)) return 'timeout';
  if (/busy|429|503/i.test(message)) return 'busy';
  if (/EMPTY_MODEL_OUTPUT/i.test(message)) return 'empty';
  return message ? `model ${message.slice(0, 80)}` : 'model';
}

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
  topic: { value: string; label: string; fresh?: boolean };
  avoidTitles: readonly string[];
  avoidTopics: readonly string[];
  complete: (prompt: string) => Promise<string>;
  attempts?: number;
}): Promise<{ ok: true; reading: GeneratedReading; attempts: ReadingAttempt[] } | { ok: false; problems: string[]; attempts: ReadingAttempt[] }> {
  const attempts = input.attempts ?? CHALLENGE_FRESH_ATTEMPTS;
  const tried: ReadingAttempt[] = [];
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
    } catch (error) {
      problems = [modelProblem(error)];
      tried.push({ attempt: attempt + 1, ok: false, problems });
      console.log(JSON.stringify({ dailyChallenge: 'attempt', level: input.level, attempt: attempt + 1, ok: false, problems }));
      continue;
    }
    const piece = parseFreshReading(raw, input.level, input.topic);
    if (!piece) {
      problems = ['json'];
      tried.push({ attempt: attempt + 1, ok: false, problems });
      console.log(JSON.stringify({ dailyChallenge: 'attempt', level: input.level, attempt: attempt + 1, ok: false, problems }));
      continue;
    }
    problems = challengeReadingProblems(piece, { titles: input.avoidTitles, topics: input.avoidTopics }, {
      allowRepeatTopic: input.topic.fresh === false,
    });
    if (problems.length) {
      const listed = problems.slice(0, 8);
      tried.push({ attempt: attempt + 1, ok: false, problems: listed });
      console.log(JSON.stringify({ dailyChallenge: 'attempt', level: input.level, attempt: attempt + 1, ok: false, problems: listed }));
      problems = listed;
      continue;
    }
    const reading = publish(piece);
    if (!reading) {
      problems = ['two paragraphs'];
      tried.push({ attempt: attempt + 1, ok: false, problems });
      console.log(JSON.stringify({ dailyChallenge: 'attempt', level: input.level, attempt: attempt + 1, ok: false, problems }));
      continue;
    }
    tried.push({ attempt: attempt + 1, ok: true, problems: [] });
    console.log(JSON.stringify({ dailyChallenge: 'attempt', level: input.level, attempt: attempt + 1, ok: true, problems: [] }));
    return { ok: true, reading, attempts: tried };
  }
  return { ok: false, problems, attempts: tried };
}
