/**
 * Prints the Monday plan. It does not insert rows and it does not call the refill.
 * A reading sample is written only when GEMINI_API_KEY or API_KEY is already in the
 * environment. The sample stays on stdout. Nothing is sent to exercise_bank.
 */
import { planWeeklySlots, type ExerciseBankKind } from '../exerciseBank.ts';

function tally(kind: ExerciseBankKind): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const item of planWeeklySlots(kind, 50)) {
    counts[item.key] = (counts[item.key] ?? 0) + 1;
  }
  return counts;
}

const plan = {
  scheduleUtc: '30 5 * * 1',
  items: { reading: 50, grammar: 50, listening: 50 },
  grammar: tally('grammar'),
  listening: tally('listening'),
  reading: tally('reading'),
  sample: 'skipped',
};

const key = process.env.GEMINI_API_KEY || process.env.API_KEY || process.env.GOOGLE_API_KEY || '';
if (key) {
  const { producePractice } = await import('../api/generate.ts');
  const { nextReadingSlot, readingBankProblems, readingCatalogTopics } = await import('../exerciseBank.ts');
  const { lessonBandName } = await import('../constants.ts');
  const samples = [];
  for (let cursor = 0; cursor < 2; cursor += 1) {
    const slot = nextReadingSlot({ cursor, counts: new Map(), random: () => 0 });
    const topic = readingCatalogTopics().find((item) => item.value === slot.topic);
    const story = await producePractice(key, {
      level: lessonBandName(slot.level),
      topic: topic?.label ?? slot.topic,
      listTopic: slot.topic,
      surprise: false,
      wordCount: slot.wordCount,
      questionCount: 5,
      vocabularyCount: 8,
      mode: 'reading',
      format: 'text',
      speakers: [],
      stage: 'story',
      sourceStory: '',
      strict: true,
    }, Date.now() + 40000);
    if (!story.ok) {
      samples.push({ slot, ok: false, stage: 'story' });
      continue;
    }
    const quiz = await producePractice(key, {
      level: lessonBandName(slot.level),
      topic: topic?.label ?? slot.topic,
      listTopic: slot.topic,
      surprise: false,
      wordCount: slot.wordCount,
      questionCount: 5,
      vocabularyCount: 8,
      mode: 'reading',
      format: 'text',
      speakers: [],
      stage: 'quiz',
      sourceStory: story.lesson.story,
      strict: true,
    }, Date.now() + 40000);
    const piece = {
      level: slot.level,
      topic: slot.topic,
      title: story.lesson.story.split(/(?<=[.!?])\s+/)[0]?.slice(0, 72) ?? '',
      story: story.lesson.story,
      vocabulary: story.lesson.vocabulary,
      quiz: quiz.ok ? quiz.lesson.quiz : [],
    };
    samples.push({
      slot,
      ok: quiz.ok && readingBankProblems(piece).length === 0,
      problems: readingBankProblems(piece),
      title: piece.title,
      words: story.lesson.wordCount,
      story: story.lesson.story,
      vocabulary: story.lesson.vocabulary,
      quiz: quiz.ok ? quiz.lesson.quiz : quiz.problems,
    });
  }
  plan.sample = 'generated';
  console.log(JSON.stringify({ ...plan, samples }, null, 2));
} else {
  console.log(JSON.stringify(plan, null, 2));
}
