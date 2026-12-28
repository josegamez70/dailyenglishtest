import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { BackButton } from './BackButton';
import { buildShareLink } from '../shareChallenge';
import { ExerciseComplete } from './ExerciseComplete';
import { SpanishWhy, answerStatus } from './SpanishWhy';
import { AnswerFeedback } from './AnswerFeedback';
import { useQuizQuestionAnchor } from '../scrollQuiz';
import { playEffect, primeAudio } from '../effects';
import { addVocabAnswers } from '../badges';
import { loadBadgeStats } from '../badgeStats';
import { publishBadgeProgress } from '../badgeToast';
import { recordScoredLesson } from '../legendsRecord';
import { useRetroTheme } from '../retroTheme';
import { translateToSpanish } from '../contextDefine';
import { defineSearchText, meaningToSave, searchLookupTerm, type DictEntry } from '../dictionary';
import { PronounceButton, stopPronunciation } from './PronounceButton';
import { SavedMeaning, SenseText } from './SenseText';
import { Mascot } from './Mascot';
import type { PronunciationAccent } from '../pronounce';
import {
  buildVocabQuiz,
  fillVocabSpanish,
  filterVocabulary,
  flashcardMeaningChoices,
  uniqueSavedWords,
  practiceOffers,
  practicePool,
  practiceRound,
  practiceSlice,
  readCachedVocabSpanish,
  shuffleItems,
  sortVocabStats,
  writeCachedVocabSpanish,
  sourceLabel,
  termKey,
  vocabSpanishGaps,
  VOCAB_QUIZ_COUNT,
  VOCAB_QUIZ_MIN,
  type PracticeSize,
  type SavedWord,
  type VocabQuizQuestion,
  type VocabSource,
  type VocabSpanishText,
} from '../vocabulary';
import {
  getVocabularyState,
  loadVocabulary,
  recordVocabAnswer,
  removeVocabularyWord,
  saveVocabularySpanish,
  saveVocabularyWord,
  subscribeVocabulary,
} from '../vocabularyStore';

type Mode = 'list' | 'choose' | 'cards' | 'quiz' | 'stats';

const FILTERS = [
  ['all', 'All'],
  ['reading', 'Reading'],
  ['listening', 'Listening'],
  ['lookup', 'From popup'],
] as const;
type SourceFilter = 'all' | VocabSource;

function SearchLookup({
  query,
  rows,
  ready,
  accent,
  onSave,
}: {
  query: string;
  rows: SavedWord[];
  ready: boolean;
  accent: PronunciationAccent;
  onSave: (entry: DictEntry) => Promise<void>;
}) {
  const [shown, setShown] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'missing'>('idle');
  const [entry, setEntry] = useState<DictEntry | null>(null);
  const [saving, setSaving] = useState(false);
  const term = searchLookupTerm(query);
  const unmatched = Boolean(term) && ready && filterVocabulary(rows, query, 'all').length === 0;

  useEffect(() => {
    setShown('');
    setStatus('idle');
    setEntry(null);
    if (!unmatched || !term) return undefined;
    let ignore = false;
    const timer = window.setTimeout(() => {
      setShown(term);
      setStatus('loading');
      setEntry(null);
      defineSearchText(term).then((result) => {
        if (ignore) return;
        setEntry(result);
        setStatus(result ? 'ready' : 'missing');
      }).catch(() => {
        if (!ignore) {
          setEntry(null);
          setStatus('missing');
        }
      });
    }, 500);
    return () => {
      ignore = true;
      window.clearTimeout(timer);
    };
  }, [unmatched, term]);

  if (!unmatched || !shown || status === 'idle') return null;

  return (
    <div className="mt-3 rounded-xl border border-slate-300 bg-white p-4 dark:border-slate-600 dark:bg-slate-800">
      {status === 'loading' && <p className="text-base">Looking up...</p>}
      {status === 'missing' && <p className="text-base">No meaning found for &quot;{shown}&quot;.</p>}
      {status === 'ready' && entry && (
        <>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold">{entry.word}</h2>
            <PronounceButton term={entry.word} accent={accent} />
          </div>
          <SenseText senses={entry.senses} note={entry.note} />
          {entry.example && <p className="mt-2 text-base text-slate-800 dark:text-slate-100">Example: {entry.example}</p>}
          <button
            type="button"
            disabled={saving}
            onClick={() => {
              setSaving(true);
              void onSave(entry).finally(() => setSaving(false));
            }}
            className="mt-3 w-full rounded-lg border-2 border-slate-900 bg-white py-2 text-base font-bold text-slate-900 hover:bg-slate-100 disabled:opacity-60 dark:border-slate-100 dark:bg-slate-900 dark:text-slate-50"
          >
            Save word
          </button>
        </>
      )}
    </div>
  );
}

function formatSavedDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(date);
}

function Flashcards({
  rows,
  onExit,
  exitLabel = 'Back to Vocabulary builder',
  persistGrades,
  onFinished,
  accent,
  onSpanish,
  roundLimit,
}: {
  rows: SavedWord[];
  onExit: () => void;
  exitLabel?: string;
  persistGrades: boolean;
  onFinished?: () => void;
  accent: PronunciationAccent;
  onSpanish?: (term: string, spanish: VocabSpanishText) => void;
  roundLimit?: number;
}) {
  const drawRound = () => (roundLimit ? practiceRound(rows, Math.random, roundLimit) : shuffleItems(rows));
  const [round, setRound] = useState(drawRound);
  const [order, setOrder] = useState(round);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [spanishOpen, setSpanishOpen] = useState(false);
  const [spanishText, setSpanishText] = useState('');
  const [spanishBusy, setSpanishBusy] = useState(false);
  const [spanishFailed, setSpanishFailed] = useState(false);
  const [meaningPick, setMeaningPick] = useState<string | null>(null);
  const spanishRequest = useRef(0);
  const card = order[index];
  const meaningKey = rows.map((item) => `${termKey(item.term)}:${item.meaning}`).join('|');
  const meaningChoices = useMemo(
    () => (card ? flashcardMeaningChoices(card, rows) : []),
    [card?.term, card?.meaning, meaningKey],
  );
  useEffect(() => {
    setSpanishOpen(false);
    setSpanishBusy(false);
    setSpanishFailed(false);
    if (!card) {
      setSpanishText('');
      return;
    }
    const stored = card.spanishMeaning.trim() || readCachedVocabSpanish(localStorage, card.term, card.meaning);
    setSpanishText(stored);
    setMeaningPick(null);
  }, [index, card?.term, card?.meaning, card?.spanishMeaning]);
  const finished = !card && order.length > 0;
  const told = useRef(false);
  useEffect(() => {
    if (!finished || told.current) return;
    told.current = true;
    onFinished?.();
  }, [finished, onFinished]);

  if (!rows.length) {
    return <p className="mt-4 text-base">Save a word to start flashcards.</p>;
  }
  if (finished) {
    return (
      <div className="mt-4">
        <p className="text-xl font-bold">You finished this set.</p>
        <button
          type="button"
          onClick={() => {
            const next = drawRound();
            setRound(next);
            setOrder(next);
            setIndex(0);
            setFlipped(false);
            told.current = false;
          }}
          className="mt-4 w-full rounded-lg bg-blue-700 py-3 text-lg font-bold text-white hover:bg-blue-800"
        >
          {roundLimit ? 'New round' : 'Shuffle'}
        </button>
        <button type="button" onClick={onExit} className="mt-3 w-full rounded-lg border-2 border-slate-900 py-3 text-lg font-bold dark:border-slate-100">
          {exitLabel}
        </button>
      </div>
    );
  }

  const grade = (correct: boolean) => {
    if (persistGrades) void recordVocabAnswer(card.term, correct);
    setFlipped(false);
    if (!correct) setOrder((current) => [...current, card]);
    setIndex((current) => current + 1);
  };

  const revealSpanish = async () => {
    if (spanishOpen) {
      setSpanishOpen(false);
      return;
    }
    setSpanishOpen(true);
    if (spanishText.trim() || !card.meaning.trim()) return;
    const ticket = spanishRequest.current + 1;
    spanishRequest.current = ticket;
    setSpanishBusy(true);
    setSpanishFailed(false);
    const line = await translateToSpanish(card.meaning);
    if (spanishRequest.current !== ticket) return;
    setSpanishBusy(false);
    if (!line) {
      setSpanishFailed(true);
      return;
    }
    setSpanishText(line);
    try { writeCachedVocabSpanish(localStorage, card.term, card.meaning, line); } catch { /* storage can be blocked */ }
    onSpanish?.(card.term, { term: card.spanishTerm, meaning: line, example: card.spanishExample });
  };

  return (
    <div className="mt-4">
      <p className="text-base font-semibold">{index < round.length ? `Card ${index + 1} of ${round.length}` : 'Review again'}</p>
      {roundLimit ? <p className="text-sm">Round of {round.length} from {rows.length} words</p> : null}
      <div className="relative mt-3">
        <div
          role="button"
          tabIndex={0}
          onClick={() => setFlipped((current) => !current)}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' && event.key !== ' ') return;
            event.preventDefault();
            setFlipped((current) => !current);
          }}
          aria-pressed={flipped}
          className="flex min-h-48 w-full flex-col items-center justify-center rounded-xl border-2 border-slate-900 bg-white p-6 text-center dark:border-slate-100 dark:bg-slate-800"
        >
          {flipped ? (
            <>
              <SavedMeaning text={card.meaning} prominent />
              {card.example && <p className="mt-3 text-base">Example: {card.example}</p>}
              <button
                type="button"
                aria-expanded={spanishOpen}
                onClick={(event) => {
                  event.stopPropagation();
                  void revealSpanish();
                }}
                className="why-es mt-4 w-full rounded-lg border-2 border-slate-900 py-2 text-base font-bold dark:border-slate-100"
              >
                {spanishOpen ? 'Hide Spanish' : 'Ver en español'}
              </button>
              {spanishOpen && spanishBusy && <p className="mt-3 text-base">Translating...</p>}
              {spanishOpen && spanishFailed && !spanishBusy && (
                <p className="mt-3 text-base" role="alert">The Spanish definition could not be loaded.</p>
              )}
              {spanishOpen && spanishText && !spanishBusy && (
                <p className="mt-3 text-xl font-bold" lang="es">{spanishText}</p>
              )}
            </>
          ) : (
            <p className="text-3xl font-bold capitalize">{card.term}</p>
          )}
        </div>
        {!flipped && meaningChoices.length > 0 && (
          <div className="mt-4 flex w-full flex-col gap-2">
            {meaningChoices.map((choice) => {
              const picked = meaningPick != null;
              const showCorrect = picked && choice.correct;
              const showWrong = picked && meaningPick === choice.text && !choice.correct;
              return (
                <button
                  key={choice.text}
                  type="button"
                  disabled={picked}
                  onClick={() => setMeaningPick(choice.text)}
                  className={showCorrect
                    ? 'rounded-lg border-2 border-green-700 bg-green-50 px-3 py-2 text-left text-base font-semibold text-slate-900 dark:border-green-500 dark:bg-green-950 dark:text-slate-50'
                    : showWrong
                      ? 'rounded-lg border-2 border-red-700 bg-red-50 px-3 py-2 text-left text-base font-semibold text-slate-900 dark:border-red-500 dark:bg-red-950 dark:text-slate-50'
                      : 'rounded-lg border-2 border-slate-900 bg-white px-3 py-2 text-left text-base font-semibold text-slate-900 disabled:opacity-70 dark:border-slate-100 dark:bg-slate-900 dark:text-slate-50'}
                >
                  {choice.text}
                </button>
              );
            })}
          </div>
        )}
        {!flipped && (
          <div className="absolute right-3 top-3">
            <PronounceButton term={card.term} accent={accent} />
          </div>
        )}
      </div>
      <p className="mt-2 text-center text-sm text-slate-700 dark:text-slate-200">Tap the card to flip.</p>
      {flipped && (
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button type="button" onClick={() => grade(true)} className="quiz-advance rounded-lg bg-blue-700 py-3 text-base font-bold text-white hover:bg-blue-800">
            I knew it
          </button>
          <button type="button" onClick={() => grade(false)} className="rounded-lg border-2 border-slate-900 py-3 text-base font-bold dark:border-slate-100">
            Again
          </button>
        </div>
      )}
    </div>
  );
}

function Quiz({
  rows,
  onExit,
  exitLabel = 'Back to Vocabulary builder',
  persistGrades,
  onFinished,
  handle,
  onHandle,
  questionLimit,
  poolCount,
}: {
  rows: SavedWord[];
  onExit: () => void;
  exitLabel?: string;
  persistGrades: boolean;
  onFinished?: () => void;
  handle: string;
  onHandle: (handle: string) => void;
  questionLimit?: number;
  poolCount?: number;
}) {
  const [questions, setQuestions] = useState<VocabQuizQuestion[] | null>(() => buildVocabQuiz(rows, Math.random, questionLimit));
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [picks, setPicks] = useState<string[]>([]);
  const [done, setDone] = useState(false);
  const [celebrate, setCelebrate] = useState(true);
  const told = useRef(false);
  const attemptStarted = useRef(Date.now());
  const badgeStart = useRef<Awaited<ReturnType<typeof loadBadgeStats>> | null>(null);
  const retro = useRetroTheme();
  const quizQuestion = useQuizQuestionAnchor();
  useEffect(() => {
    let ignore = false;
    loadBadgeStats().then((stats) => {
      if (!ignore) badgeStart.current = stats;
    }).catch(() => undefined);
    return () => { ignore = true; };
  }, []);
  useEffect(() => {
    if (!done || told.current) return;
    told.current = true;
    onFinished?.();
  }, [done, onFinished]);

  const restart = () => {
    setQuestions(buildVocabQuiz(rows, Math.random, questionLimit));
    setIndex(0);
    setScore(0);
    setPicks([]);
    setDone(false);
    setCelebrate(true);
  };

  if (!questions) {
    return (
      <div className="mt-4">
        <p className="text-base">Save at least {VOCAB_QUIZ_MIN} words with a meaning to start a quiz.</p>
        <button type="button" onClick={onExit} className="mt-4 w-full rounded-lg border-2 border-slate-900 py-3 text-lg font-bold dark:border-slate-100">
          {exitLabel}
        </button>
      </div>
    );
  }
  if (done) {
    return (
      <div className="phase2-enter mt-4">
        {celebrate && (
          <ExerciseComplete
            score={score}
            total={questions.length}
            marks={questions.map((question, item) => picks[item] === question.answer)}
            share={{
              handle,
              onHandle,
              linkFor: (next) => buildShareLink(window.location.origin, {
                mode: 'vocabulary',
                title: 'Vocabulary quiz',
                handle: next,
                percent: questions.length ? Math.round((score / questions.length) * 100) : null,
                senderCorrect: score,
                senderTotal: questions.length,
                senderSeconds: Math.max(0, Math.round((Date.now() - attemptStarted.current) / 1000)),
                lesson: {
                  mode: 'vocabulary',
                  title: 'Vocabulary quiz',
                  questions: questions.map((item) => ({
                    term: item.term,
                    prompt: item.prompt,
                    choices: item.choices,
                    answer: item.answer,
                    explanation: item.explanation,
                  })),
                },
              }),
            }}
            onReview={() => setCelebrate(false)}
            onNew={restart}
          />
        )}
        <h2 className="text-2xl font-bold">Quiz result</h2>
        <p className="mt-2 text-xl">You scored {score} out of {questions.length}.</p>
        <div className="mt-4 space-y-3">
          {questions.map((item, itemIndex) => {
            const picked = picks[itemIndex] ?? '';
            const right = picked === item.answer;
            return (
              <div
                key={`${item.term}-${itemIndex}`}
                className={`rounded-lg border-2 p-4 ${
                  right
                    ? 'border-green-700 bg-green-50 dark:border-green-600 dark:bg-green-950'
                    : 'border-red-700 bg-red-50 dark:border-red-600 dark:bg-red-950'
                }`}
              >
                <p className="text-base font-semibold text-slate-900 dark:text-slate-50">{itemIndex + 1}. {item.prompt}</p>
                <p className="mt-2 text-base text-slate-900 dark:text-slate-50">Your answer: {picked || '—'}</p>
                {!right && (
                  <p className="mt-1 text-base text-slate-900 dark:text-slate-50">Correct answer: {item.answer}</p>
                )}
                {item.explanation && (
                  <p className="mt-3 text-base text-slate-900 dark:text-slate-50">
                    <span className="font-semibold">Why: </span>
                    {item.explanation}
                  </p>
                )}
                {item.explanation && <SpanishWhy text={item.explanation} />}
              </div>
            );
          })}
        </div>
        <button
          type="button"
          onClick={restart}
          className="mt-4 w-full rounded-lg bg-blue-700 py-3 text-lg font-bold text-white hover:bg-blue-800"
        >
          Try again
        </button>
        <button type="button" onClick={onExit} className="mt-3 w-full rounded-lg border-2 border-slate-900 py-3 text-lg font-bold dark:border-slate-100">
          {exitLabel}
        </button>
      </div>
    );
  }

  const question = questions[index];
  const picked = picks[index] ?? '';
  const locked = Boolean(picked);
  const correct = picked === question.answer;
  const choose = (choice: string) => {
    if (locked) return;
    const right = choice === question.answer;
    primeAudio();
    playEffect(right ? 'correct' : 'wrong', retro);
    if (right) setScore((current) => current + 1);
    if (persistGrades) void recordVocabAnswer(question.term, right);
    setPicks((current) => {
      const next = [...current];
      next[index] = choice;
      return next;
    });
  };

  return (
    <div className="mt-4">
      <div ref={quizQuestion.ref} className="quiz-question">
        <p className="text-base font-semibold">Question {index + 1} of {questions.length}</p>
        {poolCount ? <p className="text-sm">Round of {questions.length} from {poolCount} words</p> : null}
      </div>
      <h2 className="mt-3 text-xl font-bold">{question.prompt}</h2>
      <div className="mt-4 space-y-2">
        {question.choices.map((choice) => (
          <button
            key={choice}
            type="button"
            onClick={() => choose(choice)}
            disabled={locked}
            aria-pressed={picked === choice}
            className={`w-full rounded-lg border-2 px-3 py-3 text-left text-lg font-semibold quiz-option ${
              locked && choice === question.answer
                ? 'border-green-700 bg-green-50 text-slate-900'
                : locked && choice === picked
                  ? 'border-red-700 bg-red-50 text-slate-900'
                  : 'border-slate-500 bg-white text-slate-900 hover:border-blue-700 dark:border-slate-300 dark:bg-slate-800 dark:text-slate-50'
            }`}
          >
            {choice}
          </button>
        ))}
      </div>
      {locked && (
        <AnswerFeedback
          resetKey={index}
          correct={correct}
          verdict={answerStatus(correct)}
          actionLabel={index + 1 >= questions.length ? 'See result' : 'Next'}
          onAction={() => {
            if (index + 1 >= questions.length) {
              const started = badgeStart.current;
              if (started) publishBadgeProgress(started, addVocabAnswers(started, questions.length));
              void recordScoredLesson(
                'vocabulary',
                questions.map((item) => `${item.term}\n${item.answer}`),
                score,
                questions.length,
              );
              setDone(true);
              return;
            }
            quizQuestion.scrollNext();
            setIndex((current) => current + 1);
          }}
        >
          {!correct && (
            <p className="mt-1 text-base">Correct answer: {question.answer}</p>
          )}
          {question.explanation && (
            <p className="mt-3 text-base">
              <span className="font-semibold">Why: </span>
              {question.explanation}
            </p>
          )}
          <SpanishWhy text={[answerStatus(correct), !correct ? `The answer is ${question.answer}.` : '', question.explanation].filter(Boolean).join(' ')} />
        </AnswerFeedback>
      )}
    </div>
  );
}

function VocabCard({
  row,
  accent,
  initialLang = 'en',
  initialMore = false,
  onRemove,
  onSpanish,
}: {
  row: SavedWord;
  accent: PronunciationAccent;
  initialLang?: 'en' | 'es';
  initialMore?: boolean;
  onRemove: () => void;
  onSpanish: (term: string, spanish: VocabSpanishText) => void;
}) {
  const [lang, setLang] = useState<'en' | 'es'>(initialLang);
  const [spanish, setSpanish] = useState<VocabSpanishText>({
    term: row.spanishTerm,
    meaning: row.spanishMeaning,
    example: row.spanishExample,
  });
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const request = useRef(0);

  useEffect(() => {
    setSpanish({
      term: row.spanishTerm,
      meaning: row.spanishMeaning,
      example: row.spanishExample,
    });
  }, [row.spanishTerm, row.spanishMeaning, row.spanishExample]);

  const showSpanish = async () => {
    setLang('es');
    const current = {
      term: row.term,
      meaning: row.meaning,
      example: row.example,
      spanishTerm: spanish.term || row.spanishTerm,
      spanishMeaning: spanish.meaning || row.spanishMeaning,
      spanishExample: spanish.example || row.spanishExample,
    };
    if (vocabSpanishGaps(current).length === 0) {
      setFailed(false);
      return;
    }
    const ticket = request.current + 1;
    request.current = ticket;
    setBusy(true);
    setFailed(false);
    const filled = await fillVocabSpanish(current, translateToSpanish);
    if (request.current !== ticket) return;
    setSpanish(filled);
    setBusy(false);
    if (
      filled.term !== current.spanishTerm
      || filled.meaning !== current.spanishMeaning
      || filled.example !== current.spanishExample
    ) onSpanish(row.term, filled);
    setFailed(!filled.complete);
  };

  const meaning = lang === 'es' ? spanish.meaning : row.meaning;
  const example = lang === 'es' ? spanish.example : row.example;
  return (
    <li className="vocab-card rounded-xl border border-slate-300 bg-white p-4 dark:border-slate-600 dark:bg-slate-800">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <h2 className="text-xl font-bold capitalize">{row.term}</h2>
          <PronounceButton term={row.term} accent={accent} />
        </div>
        <button type="button" onClick={onRemove} className="choice-pill min-h-11 shrink-0 rounded-lg border-2 border-slate-900 px-3 py-2 text-sm font-bold dark:border-slate-100">
          Delete
        </button>
      </div>
      <div className="vocab-lang" role="group" aria-label="Language">
        <button type="button" aria-pressed={lang === 'en'} onClick={() => setLang('en')}>English</button>
        <button type="button" aria-pressed={lang === 'es'} onClick={() => { void showSpanish(); }}>Español</button>
      </div>
      {lang === 'es' && spanish.term && <p className="mt-3 text-xl font-bold">{spanish.term}</p>}
      {lang === 'es' && busy && <p className="mt-2 text-base">Translating...</p>}
      {lang === 'es' && failed && !busy && (
        <button type="button" className="vocab-more" onClick={() => { void showSpanish(); }}>Try again</button>
      )}
      {(lang === 'en' || Boolean(meaning)) && (
        <SavedMeaning key={lang} text={meaning} initialOpen={initialMore && lang === 'en'} roomy />
      )}
      {example && (
        <p className="mt-2 text-base text-slate-800 dark:text-slate-100">{lang === 'es' ? 'Ejemplo' : 'Example'}: {example}</p>
      )}
      <p className="mt-2 text-sm text-slate-700 dark:text-slate-200">
        {sourceLabel(row.sourceType)}
        {row.lessonTitle ? ` · ${row.lessonTitle}` : ''}
        {row.topic && row.topic !== row.lessonTitle ? ` · ${row.topic}` : ''}
        {row.level ? ` · ${row.level}` : ''}
        {row.createdAt ? ` · ${formatSavedDate(row.createdAt)}` : ''}
      </p>
    </li>
  );
}

export function VocabularyPage({
  userId,
  fixture,
  onBack,
  onSignIn,
  practice = null,
  onFinished,
  onGoLessons,
  voice = 'british',
  shot = null,
  handle = '',
  onHandle = () => undefined,
}: {
  userId: string | null;
  /** Sample rows for a local preview. Skips the database. */
  fixture?: SavedWord[];
  onBack?: () => void;
  onSignIn?: () => void;
  /** Opened from a task pack. Skips the word list and starts this activity. */
  practice?: 'flashcards' | 'quiz' | null;
  onFinished?: () => void;
  onGoLessons?: () => void;
  /** Profile accent. British uses en-GB speech when the dictionary has no recording. */
  voice?: PronunciationAccent;
  /** Local screenshot: open the first card in English, Spanish, or with More expanded. */
  shot?: 'english' | 'spanish' | 'more' | null;
  handle?: string;
  onHandle?: (handle: string) => void;
}) {
  useEffect(() => () => stopPronunciation(), []);
  const live = useSyncExternalStore(subscribeVocabulary, getVocabularyState, getVocabularyState);
  const [localRows, setLocalRows] = useState<SavedWord[]>(fixture ?? []);
  const [query, setQuery] = useState('');
  const [source, setSource] = useState<SourceFilter>('all');
  const [mode, setMode] = useState<Mode>(practice === 'flashcards' ? 'cards' : practice === 'quiz' ? 'quiz' : 'list');
  const [chooseKind, setChooseKind] = useState<'cards' | 'quiz'>('cards');
  const [deck, setDeck] = useState<SavedWord[]>([]);
  const [ready, setReady] = useState(Boolean(fixture) || !userId);

  useEffect(() => {
    if (fixture || !userId) return;
    let ignore = false;
    loadVocabulary().then(() => {
      if (!ignore) setReady(true);
    }).catch(() => {
      if (!ignore) setReady(true);
    });
    return () => { ignore = true; };
  }, [fixture, userId]);

  const rows = fixture ? localRows : live.rows;
  const missing = fixture ? false : live.missing;
  const listed = uniqueSavedWords(rows);
  const visible = filterVocabulary(listed, query, source);
  const practiceRows = filterVocabulary(listed, '', source);
  const quizReady = practiceRows.filter((row) => row.meaning.trim()).length >= 4;
  const withMeaning = rows.filter((row) => row.meaning.trim()).length;
  const practiceBlocked = practice === 'flashcards'
    ? rows.length === 0
    : practice === 'quiz'
      ? withMeaning < 4
      : false;

  const remove = (term: string) => {
    if (fixture) {
      setLocalRows((current) => current.filter((row) => row.term.toLowerCase() !== term.toLowerCase()));
      return;
    }
    void removeVocabularyWord(term);
  };

  return (
    <div className="mx-auto w-full max-w-3xl">
      {onBack && (mode === 'list' || practice) && <BackButton onClick={onBack} label={practice ? 'Back to Task packs' : 'Back'} />}
      {!practice && mode !== 'list' && (
        <BackButton onClick={() => setMode('list')} label="Back to Vocabulary builder" />
      )}
      <div className="mascot-header">
        <Mascot id="cassie-vocabulario" size="sm" />
        <h1 className="mascot-header-copy text-2xl font-bold">Vocabulary builder</h1>
      </div>
      {(userId || fixture) && (
        <p className="mt-1 text-base font-semibold" role="status">{rows.length} saved</p>
      )}
      {!userId && !fixture && (
        <div className="mt-3">
          <p className="text-base">Sign in to save words and practice them. Academy students can use this too.</p>
          {onSignIn && (
            <button type="button" onClick={onSignIn} className="mt-3 rounded-lg bg-blue-700 px-4 py-2 text-base font-bold text-white">
              Sign in
            </button>
          )}
        </div>
      )}
      {missing && <p className="mt-3 text-base">Vocabulary builder will be ready after the database update.</p>}
      {mode === 'list' && (userId || fixture) && (
        <>
          <p className="mt-2 text-base">Words you save from a lesson or from the word popup.</p>
          <label className="mt-4 block text-base font-semibold" htmlFor="vocab-search">Search</label>
          <input
            id="vocab-search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Word or meaning"
            className="mt-1 w-full rounded-lg border-2 border-slate-500 bg-white px-3 py-2.5 text-base dark:border-slate-300 dark:bg-slate-900"
          />
          <SearchLookup
            query={query}
            rows={rows}
            ready={ready && !missing}
            accent={voice}
            onSave={async (entry) => {
              const meaning = meaningToSave(entry.senses);
              const example = entry.example || '';
              const term = entry.word || searchLookupTerm(query) || query.trim();
              if (fixture) {
                setLocalRows((current) => [{
                  id: term,
                  term,
                  meaning,
                  example,
                  spanishTerm: entry.spanish || '',
                  spanishMeaning: '',
                  spanishExample: '',
                  sourceType: 'lookup',
                  lessonTitle: '',
                  topic: '',
                  level: '',
                  createdAt: new Date().toISOString(),
                  correctCount: 0,
                  wrongCount: 0,
                }, ...current.filter((row) => termKey(row.term) !== termKey(term))]);
                return;
              }
              await saveVocabularyWord({
                term,
                meaning,
                example,
                spanishTerm: entry.spanish || '',
                sourceType: 'lookup',
                lessonTitle: '',
                topic: '',
                level: '',
              });
            }}
          />
          <label className="mt-4 block text-base font-semibold" htmlFor="vocab-filter">Filter · Filtro</label>
          <select
            id="vocab-filter"
            value={source}
            onChange={(event) => setSource(event.target.value as SourceFilter)}
            className="mt-1 w-full rounded-lg border-2 border-slate-500 bg-white px-3 py-2.5 text-base font-semibold text-slate-900 dark:border-slate-300 dark:bg-slate-900 dark:text-slate-50"
          >
            {FILTERS.map(([id, label]) => (
              <option key={id} value={id}>{label} ({filterVocabulary(listed, '', id).length})</option>
            ))}
          </select>
          <div className="vocab-practice mt-4 grid grid-cols-2 items-stretch gap-2">
            <button type="button" onClick={() => { setChooseKind('cards'); setMode('choose'); }} disabled={practiceRows.length === 0} className="choice-pill quiz-advance h-full rounded-lg bg-blue-700 py-3 text-base font-bold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-700">
              Flashcards
            </button>
            <button
              type="button"
              onClick={() => { if (quizReady) { setChooseKind('quiz'); setMode('choose'); } }}
              disabled={!quizReady}
              aria-describedby={quizReady ? undefined : 'vocab-quiz-hint'}
              className={quizReady
                ? 'choice-pill quiz-advance h-full rounded-lg border-2 border-slate-900 py-3 text-base font-bold dark:border-slate-100'
                : 'choice-pill h-full rounded-lg border-2 border-slate-400 py-3 text-base font-bold text-slate-500'}
            >
              Quiz
            </button>
          </div>
          {!quizReady && <p id="vocab-quiz-hint" className="mt-2 text-sm">A quiz needs at least 4 saved words with a meaning.</p>}
          <button type="button" onClick={() => setMode('stats')} className="choice-pill mt-2 w-full rounded-lg border-2 border-slate-900 py-3 text-base font-bold dark:border-slate-100">
            Stats
          </button>
          {!ready && <p className="mt-4 text-base">Loading...</p>}
          {ready && visible.length === 0 && !missing && rows.length === 0 && (
            <p className="mt-4 text-base">You have no saved words yet. Tick a key word in a lesson, or press Save word in the word popup.</p>
          )}
          {ready && visible.length === 0 && !missing && rows.length > 0 && (
            <div className="mt-4">
              <p className="text-base">No words match this search or filter.</p>
              <button
                type="button"
                onClick={() => { setQuery(''); setSource('all'); }}
                className="choice-pill mt-3 rounded-lg border-2 border-slate-900 px-4 py-2 text-base font-bold dark:border-slate-100"
              >
                Clear search and filters
              </button>
            </div>
          )}
          <ul className="mt-4 space-y-3">
            {visible.map((row, index) => (
              <VocabCard
                key={row.id || row.term}
                row={row}
                accent={voice}
                initialLang={index === 0 && shot === 'spanish' ? 'es' : 'en'}
                initialMore={index === 0 && shot === 'more'}
                onRemove={() => remove(row.term)}
                onSpanish={(term, spanish) => {
                  if (fixture) {
                    setLocalRows((current) => current.map((item) => (
                      termKey(item.term) === termKey(term)
                        ? { ...item, spanishTerm: spanish.term, spanishMeaning: spanish.meaning, spanishExample: spanish.example }
                        : item
                    )));
                    return;
                  }
                  void saveVocabularySpanish(term, spanish);
                }}
              />
            ))}
          </ul>
        </>
      )}
      {mode === 'choose' && (userId || fixture) && (
        <PracticeChooser
          kind={chooseKind}
          rows={practiceRows}
          onStart={(size) => {
            setDeck(practiceSlice(practicePool(practiceRows, chooseKind), size));
            setMode(chooseKind);
          }}
        />
      )}
      {mode === 'stats' && (userId || fixture) && (
        <>
          <p className="mt-2 text-base">Correct and wrong answers from your vocabulary quiz. This is not a grade. Most recently tested first. Untested words are last.</p>
          {rows.length === 0 && <p className="mt-4 text-base">You have no saved words yet.</p>}
          <ul className="mt-4 space-y-3">
            {sortVocabStats(rows).map((row) => (
              <li key={row.id || row.term} className="rounded-xl border border-slate-300 bg-white p-4 dark:border-slate-600 dark:bg-slate-800">
                <p className="text-lg font-bold">{row.term}</p>
                <p className="mt-1 text-base">{row.correctCount} correct, {row.wrongCount} wrong</p>
                <p className="mt-1 text-sm">{row.lastTestedAt ? 'Tested' : 'Not tested yet'}</p>
              </li>
            ))}
          </ul>
        </>
      )}
      {practice && practiceBlocked && (
        <div className="mt-4">
          <p className="text-base">
            {practice === 'quiz'
              ? 'A quiz needs at least 4 saved words with a meaning. Save more words in a reading or listening lesson. The rest of the pack is not waiting on this.'
              : 'Save a word in a reading or listening lesson to start flashcards. The rest of the pack is not waiting on this.'}
          </p>
          {onGoLessons && (
            <button type="button" onClick={onGoLessons} className="mt-4 w-full rounded-lg bg-blue-700 py-3 text-lg font-bold text-white hover:bg-blue-800">
              Go to lessons
            </button>
          )}
        </div>
      )}
      {mode === 'cards' && !practiceBlocked && (
        <Flashcards
          rows={practice ? rows : deck}
          roundLimit={practice ? undefined : VOCAB_QUIZ_COUNT}
          onExit={practice ? (onBack ?? (() => setMode('list'))) : () => setMode('list')}
          exitLabel={practice ? 'Back to Task packs' : 'Back to Vocabulary builder'}
          persistGrades={!fixture && Boolean(userId)}
          onFinished={onFinished}
          accent={voice}
          onSpanish={(term, spanish) => {
            if (fixture) {
              setLocalRows((current) => current.map((item) => (
                termKey(item.term) === termKey(term)
                  ? { ...item, spanishTerm: spanish.term, spanishMeaning: spanish.meaning, spanishExample: spanish.example }
                  : item
              )));
              return;
            }
            void saveVocabularySpanish(term, spanish);
          }}
        />
      )}
      {mode === 'quiz' && !practiceBlocked && (
        <Quiz rows={practice ? rows : deck} questionLimit={practice ? undefined : VOCAB_QUIZ_COUNT} poolCount={practice ? undefined : deck.length} onExit={practice ? (onBack ?? (() => setMode('list'))) : () => setMode('list')} exitLabel={practice ? 'Back to Task packs' : 'Back to Vocabulary builder'} persistGrades={!fixture && Boolean(userId)} onFinished={onFinished} handle={handle} onHandle={onHandle} />
      )}
    </div>
  );
}

function PracticeChooser({
  kind,
  rows,
  onStart,
}: {
  kind: 'cards' | 'quiz';
  rows: SavedWord[];
  onStart: (size: PracticeSize) => void;
}) {
  const offers = practiceOffers(rows, kind);
  return (
    <div className="mt-4">
      <h2 className="text-xl font-bold">{kind === 'cards' ? 'Flashcards' : 'Quiz'}</h2>
      <p className="mt-2 text-base">How many words? The set is always shuffled.</p>
      <p className="mt-1 text-sm">¿Cuántas palabras? El orden es siempre aleatorio.</p>
      <p className="mt-2 text-sm">This set follows the current filter{kind === 'quiz' ? ' and words that have a meaning' : ''}. Each round uses up to 10 words from it.</p>
      <div className="mt-3 flex flex-col gap-2">
        {offers.filter((offer) => !offer.hidden).map((offer) => (
          <div key={offer.id}>
            <button
              type="button"
              disabled={offer.disabled}
              onClick={() => onStart(offer.id)}
              className="choice-pill w-full rounded-lg border-2 border-slate-900 bg-white px-3 py-3 text-left disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-100 dark:bg-slate-900"
            >
              <span className="block text-lg font-bold">{offer.label} · {offer.count}</span>
              <span className="block text-sm">{offer.spanish}</span>
            </button>
            {offer.disabled && (
              <p className="mt-1 text-sm">A quiz needs at least {VOCAB_QUIZ_MIN} words. Un quiz necesita al menos {VOCAB_QUIZ_MIN}.</p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
