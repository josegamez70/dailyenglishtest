import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { bankUnavailable, grammarSetFromBankPayload, listeningLessonFromBankPayload, readingLessonFromBankPayload } from '../exerciseBank.ts';
import { respeakStaleDialogue, signListeningAudio, voicePairFromDimensions } from '../exerciseBankServer.ts';
import {
  buildChallengeReport,
  challengeLevel,
  challengeWhy,
  elapsedSeconds,
  firstChallengeItems,
  gradeGrammarItems,
  gradeQuestions,
  listeningLevelForChallenge,
  challengeVocabulary,
  readingChallengeSlice,
  todayMadrid,
  type ChallengeLevel,
  type ChallengeReportItem,
} from '../dailyChallenge.ts';
import { presentChunks, presentOptions, type GrammarExerciseType, type GrammarLevel } from '../grammarSet.ts';
import { readEnvValue, runtimeEnv } from '../taskMail.ts';
import { CHALLENGE_DEDUP_AFTER, grammarSetOpening, pickChallengeRow, pickLeastServed, READING_SERVED_DAYS, SKILL_SERVED_DAYS, type ServedMark } from '../challengePick.ts';
import { freshWindow, preferReadingBand, readingWordSlack } from '../challengeFresh.ts';
import { countWords } from '../lessonUtils.ts';
import { ensureDailyBankPiece, ensureDailyReading, geminiKey, readServedMarks, retryDue, type StoredReading } from '../dailyChallengeStore.ts';
import { nudgeDailyChallenge } from './daily-challenge-schedule.ts';
import { levelAccess } from '../levelProgress.ts';
import { LEVEL_UNLOCKS_ENABLED } from '../levelUnlocks.ts';

type BankRow = {
  id: string;
  level: string;
  exercise_type: string;
  payload: unknown;
  dimensions: unknown;
  content_hash: string;
};

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  });
}

function bearer(req: Request): string | null {
  const match = (req.headers.get('authorization') ?? '').match(/^Bearer\s+(\S+)/i);
  return match?.[1] ?? null;
}

async function pool(admin: SupabaseClient, kind: 'reading' | 'listening' | 'grammar', level: string): Promise<BankRow[] | null> {
  const listed = await admin
    .from('exercise_bank')
    .select('id, level, exercise_type, payload, dimensions, content_hash')
    .eq('kind', kind)
    .eq('active', true)
    .eq('level', level)
    .order('content_hash', { ascending: true })
    .limit(1000);
  if (listed.error) return null;
  return (listed.data ?? []) as BankRow[];
}

function readingWordCount(row: BankRow): number {
  const dims = row.dimensions && typeof row.dimensions === 'object' ? row.dimensions as { wordCount?: unknown } : {};
  const payload = row.payload && typeof row.payload === 'object' ? row.payload as { wordCount?: unknown } : {};
  const words = Number(dims.wordCount ?? payload.wordCount ?? 0);
  return Number.isFinite(words) ? words : 0;
}

function readingOf(row: BankRow) {
  const dims = row.dimensions && typeof row.dimensions === 'object' ? row.dimensions as { topic?: unknown } : {};
  const lesson = readingLessonFromBankPayload(row.payload, String(dims.topic ?? ''));
  if (!lesson) return null;
  const quiz = lesson.quiz.map((item, index) => ({
    question: item.question,
    options: presentOptions(item.options, `${item.question}|${index}`),
    correctAnswer: item.correctAnswer,
    explanation: item.explanation,
    supportingSentence: item.supportingSentence,
    why: challengeWhy(item),
  }));
  const slice = readingChallengeSlice(lesson.story, quiz);
  if (!slice) return null;
  return {
    title: lesson.title,
    topic: lesson.topicLabel,
    story: slice.story,
    quiz: slice.quiz,
    vocabulary: lesson.vocabulary,
  };
}

function listeningParsed(row: BankRow) {
  const dims = row.dimensions && typeof row.dimensions === 'object' ? row.dimensions as { wordCount?: unknown; questionCount?: unknown } : {};
  const body = row.payload && typeof row.payload === 'object' ? row.payload as { level?: unknown; format?: unknown } : {};
  const lesson = listeningLessonFromBankPayload(row.payload, row.dimensions, {
    level: String(body.level ?? row.level),
    format: String(body.format ?? ''),
    topic: null,
    wordCount: Number(dims.wordCount),
    questionCount: Number(dims.questionCount),
  });
  if (!lesson) return null;
  return {
    title: lesson.title,
    topic: lesson.topicLabel,
    story: lesson.story,
    dialogue: lesson.dialogue,
    vocabulary: lesson.vocabulary,
    audioPath: String((row.dimensions as { audioPath?: unknown } | null)?.audioPath ?? ''),
    voicePair: lesson.format === 'dialogue' ? voicePairFromDimensions(row.dimensions) : undefined,
    quiz: lesson.quiz.map((item, index) => ({
      question: item.question,
      options: presentOptions(item.options, `${item.question}|listening|${index}`),
      correctAnswer: item.correctAnswer,
      explanation: item.explanation,
      supportingSentence: item.supportingSentence,
      why: challengeWhy(item),
    })),
  };
}

function listeningSlice(row: BankRow) {
  const full = listeningParsed(row);
  if (!full) return null;
  const quiz = firstChallengeItems(full.quiz);
  if (!quiz) return null;
  const text = [full.story, ...full.dialogue.map((turn) => turn.line)].join('\n');
  return { ...full, quiz, text, vocabulary: full.vocabulary };
}

function grammarOf(row: BankRow) {
  const set = grammarSetFromBankPayload(row.payload, {
    level: row.level as GrammarLevel,
    exercise: row.exercise_type as GrammarExerciseType,
    topic: '',
  });
  if (!set) return null;
  const items = firstChallengeItems(set.items);
  if (!items) return null;
  return {
    title: set.title,
    exercise: set.exercise,
    items: items.map((item, index) => {
      if (item.kind === 'choice') return { ...item, options: presentOptions(item.options, `${item.prompt}|${index}`) };
      if (item.kind === 'order') return { ...item, shown: presentChunks(item.chunks, `${item.chunks.join('|')}|${index}`) };
      if (item.kind === 'match') return { ...item, shown: presentChunks(item.right, `${item.left.join('|')}|${index}`) };
      return item;
    }),
  };
}

function bankReading(day: string, level: ChallengeLevel, rows: BankRow[]) {
  const row = pickChallengeRow({
    day,
    level,
    kind: 'reading',
    rows,
    id: (item) => item.content_hash,
    usable: (item) => readingOf(item) != null,
  });
  return row ? readingOf(row) : null;
}

function servedBankReading(day: string, level: ChallengeLevel, rows: BankRow[], served: ServedMark[], servedThrough?: string) {
  const prepared = rows.flatMap((row) => {
    const piece = readingOf(row);
    if (!piece) return [];
    return [{ row, piece, words: countWords(piece.story) }];
  });
  const [low, high] = readingWordSlack(level);
  const chosen = preferReadingBand(level, prepared.map((item) => ({ item, words: item.words })));
  const pool = chosen.filter((item) => item.words >= low && item.words <= high).length
    ? chosen.filter((item) => item.words >= low && item.words <= high)
    : chosen;
  const row = pickLeastServed({
    day,
    rows: pool,
    served,
    servedThrough,
    windowDays: READING_SERVED_DAYS,
    near: false,
    id: (item) => item.row.id,
    title: (item) => item.piece.title,
    opening: (item) => item.piece.story,
    usable: () => true,
  });
  if (!row) return null;
  return { ...row.piece, bankId: row.row.id };
}

function listeningOpening(row: BankRow): string {
  const piece = listeningParsed(row);
  if (!piece) return '';
  return (piece.dialogue[0]?.line || piece.story || '').slice(0, 280);
}

function grammarOpening(row: BankRow): string {
  const piece = grammarOf(row);
  if (!piece) return '';
  return grammarSetOpening(piece.items);
}

function recentReadingAvoid(day: string, level: ChallengeLevel, rows: BankRow[]): { titles: string[]; topics: string[] } {
  const titles: string[] = [];
  const topics: string[] = [];
  for (const older of freshWindow(day)) {
    if (older > CHALLENGE_DEDUP_AFTER) continue;
    const piece = bankReading(older, level, rows);
    if (!piece) continue;
    titles.push(piece.title);
    topics.push(piece.topic);
  }
  return { titles, topics };
}

export async function piecesFor(
  admin: SupabaseClient,
  day: string,
  level: ChallengeLevel,
  fresh: {
    apiKey: string;
    attempts: number;
    deadline: number;
    attemptBudgetMs?: number;
    replaceBank?: boolean;
    historyDay?: string;
    allowOtherDay?: boolean;
  },
) {
  const [readingRows, listeningRows, grammarRows] = await Promise.all([
    pool(admin, 'reading', level),
    pool(admin, 'listening', listeningLevelForChallenge(level)),
    pool(admin, 'grammar', level),
  ]);
  if (!readingRows || !listeningRows || !grammarRows) return null;
  const longReadings = readingRows;
  const historyDay = fresh.historyDay ?? day;
  const servedReadings = await readServedMarks(admin, historyDay, level, 'reading');
  const fallback = day > CHALLENGE_DEDUP_AFTER
    ? servedBankReading(day, level, longReadings, servedReadings, historyDay)
    : bankReading(day, level, readingRows.filter((row) => readingWordCount(row) >= 200));
  const avoid = recentReadingAvoid(day, level, readingRows.filter((row) => readingWordCount(row) >= 200));
  const ensured = await ensureDailyReading({
    admin,
    day,
    level,
    apiKey: fresh.apiKey,
    avoidTitles: [...avoid.titles, ...servedReadings.map((item) => item.title)],
    avoidTopics: avoid.topics,
    bank: fallback as StoredReading | null,
    attempts: fresh.attempts,
    deadline: fresh.deadline,
    attemptBudgetMs: fresh.attemptBudgetMs,
    replaceBank: fresh.replaceBank,
    historyDay,
    allowOtherDay: fresh.allowOtherDay,
  });
  const reading = ensured.reading ?? fallback;
  const storedListening = await ensureDailyBankPiece({
    admin,
    day,
    level,
    kind: 'listening',
    historyDay,
    choose: (served) => {
      const row = pickLeastServed({
        day,
        rows: listeningRows,
        served,
        servedThrough: historyDay,
        windowDays: SKILL_SERVED_DAYS,
        near: true,
        id: (item) => item.id,
        title: (item) => listeningSlice(item)?.title ?? '',
        opening: (item) => listeningOpening(item),
        usable: (item) => listeningSlice(item) != null,
      });
      if (!row) return null;
      const piece = listeningSlice(row);
      return piece ? { bankId: row.id, title: piece.title, opening: listeningOpening(row) } : null;
    },
  });
  const listeningRow = storedListening
    ? listeningRows.find((row) => row.id === storedListening.bankId) ?? null
    : pickChallengeRow({
      day,
      level,
      kind: 'listening',
      rows: listeningRows,
      id: (row) => row.content_hash,
      usable: (row) => listeningSlice(row) != null,
    });
  if (listeningRow) await respeakStaleDialogue(admin, listeningRow);
  const listeningPiece = listeningRow ? listeningSlice(listeningRow) : null;
  const listening = listeningPiece ? { ...listeningPiece, bankId: listeningRow?.id ?? '' } : null;
  const storedGrammar = await ensureDailyBankPiece({
    admin,
    day,
    level,
    kind: 'grammar',
    historyDay,
    choose: (served) => {
      const row = pickLeastServed({
        day,
        rows: grammarRows,
        served,
        servedThrough: historyDay,
        windowDays: SKILL_SERVED_DAYS,
        near: true,
        id: (item) => item.id,
        title: (item) => grammarOf(item)?.title ?? '',
        opening: (item) => grammarOpening(item),
        usable: (item) => grammarOf(item) != null,
      });
      if (!row) return null;
      const piece = grammarOf(row);
      return piece ? { bankId: row.id, title: piece.title, opening: grammarOpening(row) } : null;
    },
  });
  const grammarRow = storedGrammar
    ? grammarRows.find((row) => row.id === storedGrammar.bankId) ?? null
    : pickChallengeRow({
      day,
      level,
      kind: 'grammar',
      rows: grammarRows,
      id: (row) => row.content_hash,
      usable: (row) => grammarOf(row) != null,
    });
  return {
    reading,
    listening,
    grammar: grammarRow ? grammarOf(grammarRow) : null,
    readingSource: ensured.source,
    readingRetryAt: ensured.reading?.retryAt ?? '',
    readingProblems: ensured.problems,
    readingAttempts: ensured.attempts,
  };
}

type AttemptRow = {
  level: string;
  started_at: string;
  submitted_at: string | null;
  correct: number | null;
  total: number | null;
  reading_correct: number | null;
  listening_correct: number | null;
  grammar_correct: number | null;
  reading_total: number | null;
  listening_total: number | null;
  grammar_total: number | null;
  answers?: unknown;
};

const ATTEMPT_COLUMNS = 'level, started_at, submitted_at, correct, total, reading_correct, listening_correct, grammar_correct, reading_total, listening_total, grammar_total';

function missingTable(error: { code?: string; message?: string } | null): boolean {
  return bankUnavailable(error);
}

function missingAnswersColumn(error: { code?: string; message?: string } | null): boolean {
  const message = `${error?.code ?? ''} ${error?.message ?? ''}`.toLowerCase();
  return message.includes('42703') || (message.includes('answers') && (message.includes('does not exist') || message.includes('schema cache') || message.includes('pgrst204')));
}

function storedReport(value: unknown): ChallengeReportItem[] | null {
  const record = value && typeof value === 'object' ? value as { report?: unknown } : null;
  if (!record || !Array.isArray(record.report)) return null;
  const rows = record.report.flatMap((item) => {
    const row = item && typeof item === 'object' ? item as ChallengeReportItem : null;
    if (!row || (row.part !== 'reading' && row.part !== 'listening' && row.part !== 'grammar')) return [];
    return [{
      part: row.part,
      question: String(row.question ?? ''),
      userAnswer: String(row.userAnswer ?? '—'),
      correctAnswer: String(row.correctAnswer ?? ''),
      correct: row.correct === true,
      why: String(row.why ?? ''),
    }];
  });
  return rows.length ? rows : null;
}

async function readAttempt(admin: SupabaseClient, userId: string, day: string): Promise<{
  attempt: AttemptRow | null;
  tableMissing: boolean;
  answersMissing: boolean;
}> {
  const withAnswers = await admin
    .from('daily_challenge_attempts')
    .select(`${ATTEMPT_COLUMNS}, answers`)
    .eq('user_id', userId)
    .eq('madrid_day', day)
    .maybeSingle();
  if (!withAnswers.error) {
    return { attempt: (withAnswers.data ?? null) as AttemptRow | null, tableMissing: false, answersMissing: false };
  }
  if (!missingAnswersColumn(withAnswers.error)) {
    return { attempt: null, tableMissing: missingTable(withAnswers.error), answersMissing: false };
  }
  const plain = await admin
    .from('daily_challenge_attempts')
    .select(ATTEMPT_COLUMNS)
    .eq('user_id', userId)
    .eq('madrid_day', day)
    .maybeSingle();
  return {
    attempt: (plain.data ?? null) as AttemptRow | null,
    tableMissing: Boolean(plain.error && missingTable(plain.error)),
    answersMissing: true,
  };
}

export default async (req: Request) => {
  if (req.method === 'OPTIONS') return json(200, { ok: true });
  if (req.method !== 'POST') return json(405, { ok: false, message: 'Method not allowed' });
  const token = bearer(req);
  if (!token) return json(401, { ok: false, message: 'Sign in to open the daily challenge.' });
  const env = runtimeEnv();
  const url = readEnvValue(env, 'SUPABASE_URL') || readEnvValue(env, 'VITE_SUPABASE_URL');
  const key = readEnvValue(env, 'SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) return json(500, { ok: false, message: 'The challenge is not available yet.' });
  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const userResult = await admin.auth.getUser(token);
  const userId = userResult.data.user?.id;
  if (userResult.error || !userId) return json(401, { ok: false, message: 'Sign in to open the daily challenge.' });

  let body: { action?: string; level?: unknown; reading?: unknown; listening?: unknown; grammar?: unknown } = {};
  try {
    body = await req.json() as typeof body;
  } catch {
    body = {};
  }
  const day = todayMadrid();
  const scored = await admin.from('test_results').select('level, score, total, mode').eq('user_id', userId);
  const access = levelAccess(null, scored.error || !Array.isArray(scored.data) ? [] : scored.data);
  const accessFields = {
    b1Passes: access.b1Passes,
    b2Passes: access.b2Passes,
    b2Open: LEVEL_UNLOCKS_ENABLED ? access.b2 : true,
    c1Open: LEVEL_UNLOCKS_ENABLED ? access.c1 : true,
  };

  const loaded = await readAttempt(admin, userId, day);
  const tableMissing = loaded.tableMissing;
  let answersMissing = loaded.answersMissing;
  let attempt = loaded.attempt;
  let level: ChallengeLevel = attempt ? challengeLevel(attempt.level) : 'B1';

  if (!attempt && body.action === 'start') {
    const requested = challengeLevel(typeof body.level === 'string' ? body.level : 'B1');
    if (LEVEL_UNLOCKS_ENABLED && ((requested === 'B2' && !access.b2) || (requested === 'C1' && !access.c1))) {
      return json(200, { ok: false, message: 'That level is not open yet.' });
    }
    level = requested;
    if (!tableMissing) {
      const inserted = await admin.from('daily_challenge_attempts').insert({
        user_id: userId,
        madrid_day: day,
        level,
      }).select(ATTEMPT_COLUMNS).maybeSingle();
      if (inserted.error && !missingTable(inserted.error)) {
        const again = await readAttempt(admin, userId, day);
        attempt = again.attempt;
        answersMissing = again.answersMissing;
      } else {
        attempt = (inserted.data ?? null) as AttemptRow | null;
      }
      if (attempt) level = challengeLevel(attempt.level);
    }
  }

  if (!attempt && body.action !== 'start' && body.action !== 'submit') {
    return json(200, {
      ok: true,
      choosing: true,
      missing: tableMissing,
      day,
      level: 'B1',
      startedAt: null,
      submitted: null,
      reading: null,
      listening: null,
      grammar: null,
      ...accessFields,
    });
  }

  const built = await piecesFor(admin, day, level, {
    apiKey: geminiKey(env),
    attempts: 0,
    deadline: Date.now(),
    replaceBank: false,
  });
  if (built?.readingSource === 'bank' && retryDue(built.readingRetryAt)) nudgeDailyChallenge();
  if (!built || !built.reading || !built.listening || !built.grammar) {
    return json(200, { ok: false, message: "Today's challenge is not ready yet." });
  }
  const audioUrl = built.listening.audioPath ? await signListeningAudio(admin, built.listening.audioPath) : null;

  const words = challengeVocabulary({
    readingStory: built.reading.story,
    readingVocabulary: built.reading.vocabulary,
    listeningText: built.listening.text,
    listeningVocabulary: built.listening.vocabulary,
  });
  const pack = {
    reading: { title: built.reading.title, topic: built.reading.topic, story: built.reading.story, quiz: built.reading.quiz },
    listening: {
      title: built.listening.title,
      topic: built.listening.topic,
      audioUrl,
      quiz: built.listening.quiz,
      bankId: built.listening.bankId,
      story: built.listening.story,
      dialogue: built.listening.dialogue,
      ...(typeof built.listening.voicePair === 'number' ? { voicePair: built.listening.voicePair } : {}),
    },
    grammar: built.grammar,
    words,
  };

  if (body.action === 'submit') {
    const readingAnswers = Array.isArray(body.reading) ? body.reading.map((item) => String(item ?? '')) : [];
    const listeningAnswers = Array.isArray(body.listening) ? body.listening.map((item) => String(item ?? '')) : [];
    const grammarAnswers = Array.isArray(body.grammar)
      ? body.grammar.map((item) => (Array.isArray(item) ? item.map((part) => String(part ?? '')) : String(item ?? '')))
      : [];
    const readingCorrect = gradeQuestions(built.reading.quiz, readingAnswers);
    const listeningCorrect = gradeQuestions(built.listening.quiz, listeningAnswers);
    const grammarCorrect = gradeGrammarItems(built.grammar.items, grammarAnswers);
    const report = buildChallengeReport({
      reading: built.reading.quiz,
      listening: built.listening.quiz,
      grammar: built.grammar.items,
      readingAnswers,
      listeningAnswers,
      grammarAnswers,
    });
    const readingTotal = built.reading.quiz.length;
    const listeningTotal = built.listening.quiz.length;
    const grammarTotal = built.grammar.items.length;
    const correct = readingCorrect + listeningCorrect + grammarCorrect;
    const total = readingTotal + listeningTotal + grammarTotal;
    if (attempt?.submitted_at) {
      return json(200, {
        ok: true,
        missing: false,
        recorded: false,
        correct: attempt.correct ?? correct,
        total: attempt.total ?? total,
        seconds: elapsedSeconds(attempt.started_at, attempt.submitted_at),
        readingCorrect: attempt.reading_correct ?? readingCorrect,
        listeningCorrect: attempt.listening_correct ?? listeningCorrect,
        grammarCorrect: attempt.grammar_correct ?? grammarCorrect,
        readingTotal: attempt.reading_total ?? readingTotal,
        listeningTotal: attempt.listening_total ?? listeningTotal,
        grammarTotal: attempt.grammar_total ?? grammarTotal,
        position: null,
        report: storedReport(attempt.answers),
        answersStored: storedReport(attempt.answers) != null,
      });
    }
    if (tableMissing || !attempt) {
      return json(200, {
        ok: true,
        missing: true,
        recorded: false,
        correct,
        total,
        seconds: 0,
        readingCorrect,
        listeningCorrect,
        grammarCorrect,
        readingTotal,
        listeningTotal,
        grammarTotal,
        position: null,
        report,
        answersStored: false,
      });
    }
    const submittedAt = new Date().toISOString();
    const scorePatch = {
      submitted_at: submittedAt,
      correct,
      total,
      reading_correct: readingCorrect,
      listening_correct: listeningCorrect,
      grammar_correct: grammarCorrect,
      reading_total: readingTotal,
      listening_total: listeningTotal,
      grammar_total: grammarTotal,
    };
    let saved = answersMissing
      ? { data: null as { started_at?: string; submitted_at?: string } | null, error: null as { code?: string; message?: string } | null }
      : await admin.from('daily_challenge_attempts').update({ ...scorePatch, answers: { report } }).eq('user_id', userId).eq('madrid_day', day).is('submitted_at', null).select('started_at, submitted_at').maybeSingle();
    let answersStored = Boolean(saved.data?.submitted_at) && !answersMissing;
    if (saved.error && missingAnswersColumn(saved.error)) {
      answersMissing = true;
      answersStored = false;
      saved = await admin.from('daily_challenge_attempts').update(scorePatch).eq('user_id', userId).eq('madrid_day', day).is('submitted_at', null).select('started_at, submitted_at').maybeSingle();
    }
    if (answersMissing && !saved.data && !saved.error) {
      saved = await admin.from('daily_challenge_attempts').update(scorePatch).eq('user_id', userId).eq('madrid_day', day).is('submitted_at', null).select('started_at, submitted_at').maybeSingle();
    }
    const recorded = Boolean(saved.data?.submitted_at);
    const startedAt = saved.data?.started_at ?? attempt.started_at;
    const finishedAt = saved.data?.submitted_at ?? submittedAt;
    return json(200, {
      ok: true,
      missing: Boolean(saved.error && missingTable(saved.error)),
      recorded,
      correct,
      total,
      seconds: elapsedSeconds(startedAt, finishedAt),
      readingCorrect,
      listeningCorrect,
      grammarCorrect,
      readingTotal,
      listeningTotal,
      grammarTotal,
      position: null,
      report,
      answersStored,
    });
  }

  return json(200, {
    ok: true,
    missing: tableMissing,
    day,
    level,
    startedAt: attempt?.started_at ?? null,
    submitted: attempt?.submitted_at ? {
      correct: attempt.correct ?? 0,
      total: attempt.total ?? 0,
      seconds: elapsedSeconds(attempt.started_at, attempt.submitted_at),
      readingCorrect: attempt.reading_correct ?? 0,
      listeningCorrect: attempt.listening_correct ?? 0,
      grammarCorrect: attempt.grammar_correct ?? 0,
      readingTotal: attempt.reading_total ?? 0,
      listeningTotal: attempt.listening_total ?? 0,
      grammarTotal: attempt.grammar_total ?? 0,
      position: null,
      report: storedReport(attempt.answers),
      answersStored: storedReport(attempt.answers) != null,
    } : null,
    ...pack,
    ...accessFields,
  });
};

export const config = {
  path: '/api/daily-challenge',
};
