import { freshTopic } from '../challengeFresh.ts';
import { generateDailyReading } from '../dailyChallengeGenerate.ts';
import { todayMadrid, type ChallengeLevel } from '../dailyChallenge.ts';
import { generateLessonJson } from './generate.ts';
import { dailyChallengeJobOk, geminiKey } from '../dailyChallengeStore.ts';
import { runtimeEnv } from '../taskMail.ts';

/**
 * Returns one reading and every attempt. It does not write a row.
 * The shared model loop gives the first of two models at most 16 seconds.
 * This function stops at 22 seconds so the 26 second platform limit can still send the JSON.
 */
export default async (req: Request) => {
  const env = runtimeEnv();
  if (!dailyChallengeJobOk(req.headers.get('x-daily-challenge-secret') ?? '', env)) {
    return new Response(JSON.stringify({ ok: false, reason: 'unauthorized' }), { status: 401 });
  }
  let body: { level?: string } = {};
  try {
    body = await req.json() as typeof body;
  } catch {
    body = {};
  }
  const level: ChallengeLevel = body.level === 'B1' || body.level === 'B2' || body.level === 'C1' ? body.level : 'C1';
  const apiKey = geminiKey(env);
  if (!apiKey) {
    return new Response(JSON.stringify({ ok: false, wrote: false, level, problems: ['no key'], attempts: [] }), {
      headers: { 'content-type': 'application/json' },
    });
  }
  const topic = freshTopic(todayMadrid(), level, []);
  const stop = Date.now() + 22000;
  const generated = await generateDailyReading({
    level,
    topic,
    avoidTitles: ['Pricing the Winter Stock'],
    avoidTopics: [],
    attempts: 2,
    complete: (prompt) => {
      const left = stop - Date.now();
      if (left < 12000) throw new Error('deadline');
      return generateLessonJson(apiKey, prompt, Date.now() + Math.min(23000, left));
    },
  });
  const quiz = generated.ok
    ? generated.reading.quiz.map((item) => ({
      question: item.question,
      options: item.options,
      correctAnswer: item.correctAnswer,
    }))
    : [];
  return new Response(JSON.stringify({
    ok: generated.ok,
    wrote: false,
    source: 'dry-run',
    level,
    title: generated.ok ? generated.reading.title : '',
    topic: generated.ok ? generated.reading.topicLabel : topic.label,
    story: generated.ok ? generated.reading.story : '',
    quiz,
    problems: generated.ok ? [] : generated.problems,
    attempts: generated.attempts,
  }), { headers: { 'content-type': 'application/json' } });
};

export const config = {
  path: '/api/daily-challenge-dry-run',
  method: 'POST',
};
