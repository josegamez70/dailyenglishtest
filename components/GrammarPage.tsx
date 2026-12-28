import React, { useEffect, useRef, useState } from 'react';
import { ExerciseComplete } from './ExerciseComplete';
import { FreeLimitNotice } from './FreeLimitNotice';
import { SpanishWhy, answerStatus } from './SpanishWhy';
import { AnswerFeedback } from './AnswerFeedback';
import { useQuizQuestionAnchor } from '../scrollQuiz';
import { playEffect, primeAudio } from '../effects';
import { useRetroTheme } from '../retroTheme';
import { addExercise } from '../badges';
import { loadBadgeStats } from '../badgeStats';
import { publishBadgeProgress } from '../badgeToast';
import { recordScoredLesson } from '../legendsRecord';
import {
  exerciseLabel,
  grammarAdvanceLabel,
  grammarFormatLabel,
  grammarTopicLine,
  GRAMMAR_ITEM_COUNT,
  gradeGrammarItem,
  gradeOrder,
  grammarTitle,
  placeChunk,
  placedTexts,
  presentChunks,
  presentOptions,
  presentOrderChunks,
  resetOrder,
  undoChunk,
  type GrammarChunk,
  type GrammarChoice,
  type GrammarExerciseType,
  type GrammarItem,
  type GrammarLevel,
  type GrammarMatch,
  type GrammarOrder,
  type GrammarRewrite,
  type ItemGrade,
} from '../grammarSet';
import { grammarLessonRecord, type GrammarLaunch } from '../savedLessonMeta';
import { pickGrammarTargets, readSeenTargets, rememberSeenTargets } from '../grammarPools';
import { generateGrammarSet, loadCustomTopicAllowance } from '../services/geminiService';
import { customTopicAllowanceLine } from '../freeLessons';
import { listTestResults, saveGrammarLesson, saveTestResult, updateSavedGrammar } from '../studyStore';
import { levelsOpenedBy } from '../levelProgress';
import { publishLevelUnlocks } from '../levelUnlock';
import { LEVEL_UNLOCKS_ENABLED } from '../levelUnlocks';
import { DefinedText, DictionaryPopup } from './DefinedText';
import CheckCircleIcon from './icons/CheckCircleIcon';
import Loader from './Loader';
import XCircleIcon from './icons/XCircleIcon';
import { BackButton } from './BackButton';
import { buildShareLink } from '../shareChallenge';
import { resultEncouragement, resultMascotId, sectionHeaderMascotId } from '../mascot';
import { Mascot } from './Mascot';

type PlayOrder = GrammarOrder & { shuffled: GrammarChunk[] };
type PlayMatch = GrammarMatch & { shuffled: string[] };
type PlayItem = GrammarChoice | PlayOrder | GrammarRewrite | PlayMatch;

function asPlayItem(item: GrammarItem): PlayItem {
  if (item.kind === 'order') return { ...item, shuffled: presentOrderChunks(item.chunks, item.chunks.join('|')) };
  if (item.kind === 'match') return { ...item, shuffled: presentChunks(item.right, item.left.join('|')) };
  if (item.kind === 'choice') return { ...item, options: presentOptions(item.options, item.prompt) };
  return item;
}

function storedItem(item: PlayItem): GrammarItem {
  if (item.kind === 'order') return { kind: 'order', prompt: item.prompt, chunks: item.chunks, explanation: item.explanation };
  if (item.kind === 'match') return { kind: 'match', format: 'match', prompt: item.prompt, left: item.left, right: item.right, explanation: item.explanation };
  if (item.kind === 'rewrite') return item;
  return {
    kind: 'choice',
    ...(item.format === 'correct' || item.format === 'error' ? { format: item.format } : {}),
    prompt: item.prompt,
    options: item.options,
    correctAnswer: item.correctAnswer,
    explanation: item.explanation,
  };
}

function playedGrade(item: PlayItem, choice: string, placedIds: string[]): ItemGrade {
  if (item.kind === 'order') return gradeOrder(item, placedTexts(placedIds, item.shuffled));
  if (item.kind === 'match') return gradeGrammarItem(item, placedIds);
  return gradeGrammarItem(item, choice);
}

const LEVELS: GrammarLevel[] = ['B1', 'B2', 'C1'];
const EXERCISES: { id: GrammarExerciseType; label: string; hint: string }[] = [
  { id: 'blanks', label: 'Fill in the blanks', hint: 'A set mixes gaps, a correct sentence, a mistake to fix, a rewrite, and matching halves.' },
  { id: 'phrasal', label: 'Phrasal verbs', hint: 'A set mixes the phrasal verb, a mistake to fix, a rewrite, and matching halves.' },
  { id: 'order', label: 'Put in order', hint: 'A set mixes word order with matching halves and a sentence to choose or fix.' },
];

const GAP = '_____';
const LOAD_ESTIMATE_SECONDS = 12;

/** Word lookup for prompts, placed text, and explanations. The gap stays plain. */
function LookupText({ text }: { text: string }) {
  if (!text || text === '—') return <>{text}</>;
  if (!text.includes(GAP)) return <DefinedText text={text} />;
  const parts = text.split(GAP);
  return (
    <>
      {parts.map((part, index) => (
        <span key={index}>
          {part ? <DefinedText text={part} /> : null}
          {index < parts.length - 1 ? GAP : null}
        </span>
      ))}
    </>
  );
}

function choiceClass(active: boolean): string {
  return active
    ? 'choice-pill rounded-lg border-2 border-blue-800 bg-blue-700 px-3 py-3 text-base font-bold text-white ring-4 ring-blue-300'
    : 'choice-pill rounded-lg border-2 border-slate-500 bg-white px-3 py-3 text-base font-semibold text-slate-900 hover:border-blue-700 dark:border-slate-300 dark:bg-slate-800 dark:text-slate-50';
}

function SavedSetNote({ fromSaved, saveNote }: { fromSaved: boolean; saveNote: string | null }) {
  const text = saveNote || (fromSaved ? 'Saved set. Opening it does not use a lesson.' : '');
  if (!text) return null;
  return (
    <p className="mt-4 rounded-lg border border-emerald-700 bg-emerald-50 px-3 py-2 text-base text-emerald-950 dark:border-emerald-300 dark:bg-emerald-950 dark:text-emerald-50">
      {text}
    </p>
  );
}

export function GrammarPage({
  fontClass,
  initialLevel,
  resetNonce,
  onActiveChange,
  onLessonsChanged,
  onLessonsUsed,
  freeBlocked = false,
  onPlans,
  launch = null,
  onTaskComplete,
  onBack,
  handle = '',
  onHandle = () => undefined,
}: {
  fontStep?: number;
  fontClass: string;
  fontLabels?: string[];
  onFontStep?: (index: number) => void;
  initialLevel: GrammarLevel;
  resetNonce: number;
  onActiveChange: (active: boolean) => void;
  onLessonsChanged: () => void;
  onLessonsUsed?: (used: number) => void;
  freeBlocked?: boolean;
  onPlans?: () => void;
  launch?: GrammarLaunch | null;
  /** Called when a task grammar set is finished, so the pack can be marked done. */
  onTaskComplete?: () => void;
  onBack?: () => void;
  handle?: string;
  onHandle?: (handle: string) => void;
}) {
  const retro = useRetroTheme();
  const [level, setLevel] = useState<GrammarLevel>(initialLevel);
  const [exercise, setExercise] = useState<GrammarExerciseType>('blanks');
  const [topic, setTopic] = useState('');
  const [customTopicsLeft, setCustomTopicsLeft] = useState<number | null>(null);
  const [phase, setPhase] = useState<'setup' | 'play' | 'results'>('setup');
  const [celebrate, setCelebrate] = useState(false);
  const [items, setItems] = useState<PlayItem[]>([]);
  const [title, setTitle] = useState('');
  const [savedTopic, setSavedTopic] = useState('');
  const [index, setIndex] = useState(0);
  const quizQuestion = useQuizQuestionAnchor();
  const [choices, setChoices] = useState<string[]>([]);
  const [placed, setPlaced] = useState<string[][]>([]);
  const [grades, setGrades] = useState<ItemGrade[]>([]);
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loadingStartedAt, setLoadingStartedAt] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [limitNotice, setLimitNotice] = useState(false);
  const [fromSaved, setFromSaved] = useState(false);
  const [saveNote, setSaveNote] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const seenReset = useRef(resetNonce);
  const seenLaunch = useRef<number | null>(null);
  const persistedIdRef = useRef<string | null>(null);
  const pendingRecordRef = useRef<Record<string, unknown> | null>(null);
  const taskRef = useRef(false);

  useEffect(() => {
    onActiveChange(phase !== 'setup');
    return () => onActiveChange(false);
  }, [phase, onActiveChange]);

  useEffect(() => {
    if (seenReset.current === resetNonce) return;
    seenReset.current = resetNonce;
    abortRef.current?.abort();
    setBusy(false);
    setLoadingStartedAt(null);
    setError(null);
    setPhase('setup');
  }, [resetNonce]);

  useEffect(() => {
    if (!launch || seenLaunch.current === launch.token) return;
    seenLaunch.current = launch.token;
    abortRef.current?.abort();
    setBusy(false);
    setLoadingStartedAt(null);
    setError(null);
    setSaveNote(null);
    setLevel(launch.level);
    setExercise(launch.exercise);
    setTopic(launch.topic);
    setSavedTopic(launch.topic);
    setTitle(launch.title);
    const play = launch.items.map(asPlayItem);
    setItems(play);
    setChoices(play.map(() => ''));
    setPlaced(play.map(() => []));
    setIndex(0);
    setGrades(launch.grades ?? []);
    persistedIdRef.current = launch.id || null;
    pendingRecordRef.current = null;
    taskRef.current = launch.task === true;
    setFromSaved(Boolean(launch.id));
    if (launch.task) setSaveNote('Task. Opening it does not use a free lesson.');
    setPhase(launch.grades && launch.grades.length === launch.items.length ? 'results' : 'play');
    setCelebrate(Boolean(launch.grades && launch.grades.length === launch.items.length));
  }, [launch]);

  useEffect(() => {
    if (!launch) setTopic('');
  }, []);

  useEffect(() => {
    if (phase !== 'setup') return undefined;
    let cancelled = false;
    void loadCustomTopicAllowance().then((allowance) => {
      if (!cancelled) setCustomTopicsLeft(allowance ? allowance.remaining : null);
    });
    return () => { cancelled = true; };
  }, [phase]);

  const selected = EXERCISES.find((item) => item.id === exercise) ?? EXERCISES[0];
  const current = items[index];

  const start = async () => {
    if (freeBlocked) {
      setLimitNotice(true);
      setError(null);
      return;
    }
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setBusy(true);
    setLoadingStartedAt(Date.now());
    setError(null);
    try {
      const targets = exercise === 'order'
        ? []
        : pickGrammarTargets({
          level,
          exercise,
          seen: readSeenTargets(localStorage, level, exercise),
        });
      if (targets.length) {
        try { rememberSeenTargets(localStorage, level, exercise, targets); } catch { /* storage can be blocked */ }
      }
      const set = await generateGrammarSet({
        level,
        exercise,
        topic: topic.trim(),
        targets,
      }, controller.signal);
      if (controller.signal.aborted) return;
      const play = set.items.map(asPlayItem);
      setItems(play);
      setTitle(set.title || grammarTitle(exercise));
      setSavedTopic(set.topic);
      setChoices(play.map(() => ''));
      setPlaced(play.map(() => []));
      setIndex(0);
      setGrades([]);
      setFromSaved(false);
      setSaveNote(null);
      persistedIdRef.current = null;
      taskRef.current = false;
      pendingRecordRef.current = null;
      setPhase('play');
      if (topic.trim()) {
        setTopic('');
        void loadCustomTopicAllowance().then((allowance) => {
          setCustomTopicsLeft(allowance ? allowance.remaining : null);
        });
      }
      if (typeof set.lessonsUsed === 'number') onLessonsUsed?.(set.lessonsUsed);
      onLessonsChanged();
      const record = grammarLessonRecord(set);
      void saveGrammarLesson(record, String(record.title)).then((saved) => {
        if (saved.id) {
          persistedIdRef.current = saved.id;
          if (pendingRecordRef.current) {
            const pending = pendingRecordRef.current;
            pendingRecordRef.current = null;
            void updateSavedGrammar(saved.id, pending);
          }
          return;
        }
        if (saved.missing) {
          setSaveNote('Grammar sets will appear in Saved lessons after the database update. Reading and listening lessons are unchanged.');
        }
      }).catch(() => undefined);
    } catch (err) {
      if (controller.signal.aborted || (err instanceof Error && err.name === 'AbortError')) return;
      const code = err && typeof err === 'object' && 'code' in err ? String((err as { code?: string }).code ?? '') : '';
      if (code === 'custom_topic_limit') setCustomTopicsLeft(0);
      setError(err instanceof Error ? err.message : 'The exercises could not be created. Please try again.');
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      setBusy(false);
      setLoadingStartedAt(null);
    }
  };

  const finish = () => {
    primeAudio();
    const nextGrades = items.map((item, itemIndex) => playedGrade(item, choices[itemIndex] ?? '', placed[itemIndex] ?? []));
    setGrades(nextGrades);
    setCelebrate(true);
    setPhase('results');
    const sourceItems = items.map(storedItem);
    const record = grammarLessonRecord({
      level,
      exercise,
      topic: savedTopic,
      title: title || grammarTitle(exercise),
      items: sourceItems,
      grades: nextGrades,
      task: taskRef.current,
    });
    const savedId = persistedIdRef.current;
    if (savedId) void updateSavedGrammar(savedId, record);
    else if (taskRef.current) void saveGrammarLesson(record, String(record.title));
    else pendingRecordRef.current = record;
    if (taskRef.current) onTaskComplete?.();
    const score = nextGrades.filter((grade) => grade.correct).length;
    const priorResults = listTestResults().catch(() => null);
    void loadBadgeStats().then((before) => {
      publishBadgeProgress(before, addExercise(before, 'grammar', new Date(), { score, total: nextGrades.length }));
    }).catch(() => undefined).finally(() => {
    void saveTestResult({
      level,
      topic: savedTopic || exerciseLabel(exercise),
      title: title || grammarTitle(exercise),
      score,
      total: nextGrades.length,
      mode: 'grammar',
      wrongAnswers: nextGrades.flatMap((grade) => (
        grade.correct ? [] : [{ question: grade.prompt, userAnswer: grade.userAnswer, correctAnswer: grade.correctAnswer }]
      )),
    }).then((saved) => {
      if (!saved.ok) return;
      void priorResults.then((listed) => {
        if (!listed || !LEVEL_UNLOCKS_ENABLED) return;
        publishLevelUnlocks(levelsOpenedBy(listed.rows, { level, score, total: nextGrades.length, mode: 'grammar' }));
      });
      void recordScoredLesson(
        'grammar',
        nextGrades.map((grade) => `${grade.prompt}\n${grade.correctAnswer}`),
        score,
        nextGrades.length,
      );
    }).catch(() => undefined);
    });
  };

  const retrySet = () => {
    setItems((current) => current.map((item) => asPlayItem(storedItem(item))));
    setChoices(items.map(() => ''));
    setPlaced(items.map(() => []));
    setIndex(0);
    setGrades([]);
    setPhase('play');
  };

  const goNext = () => {
    if (!checked) {
      const item = items[index];
      const right = item ? playedGrade(item, choices[index] ?? '', placed[index] ?? []).correct : false;
      primeAudio();
      playEffect(right ? 'correct' : 'wrong', retro);
      setChecked(true);
      return;
    }
    setChecked(false);
    if (index < items.length - 1) {
      quizQuestion.scrollNext();
      setIndex(index + 1);
      return;
    }
    finish();
  };

  const leaveGrammar = () => {
    if (phase !== 'setup' && !fromSaved && !launch?.task) {
      setPhase('setup');
      return;
    }
    onBack?.();
  };
  const grammarBackLabel = phase !== 'setup' && !fromSaved && !launch?.task
    ? 'Back'
    : launch?.task
      ? 'Back to Task packs'
      : fromSaved
        ? 'Back to Saved lessons'
        : 'Back';

  const attemptStarted = useRef<number | null>(null);
  const attemptSeconds = useRef<number | null>(null);
  if (phase === 'play' && attemptStarted.current == null) attemptStarted.current = Date.now();
  if (phase === 'results' && attemptStarted.current != null && attemptSeconds.current == null) {
    attemptSeconds.current = Math.max(0, Math.round((Date.now() - attemptStarted.current) / 1000));
  }

  if (phase === 'results') {
    const score = grades.filter((grade) => grade.correct).length;
    const percentage = grades.length ? Math.round((score / grades.length) * 100) : 0;
    return (
      <div className="phase2-enter mx-auto w-full max-w-2xl">
        {onBack && <BackButton onClick={leaveGrammar} label={grammarBackLabel} />}
        <DictionaryPopup />
        {celebrate && (
          <ExerciseComplete
            score={score}
            total={grades.length}
            marks={grades.map((grade) => grade.correct)}
            share={{
              handle,
              onHandle,
              linkFor: (next) => buildShareLink(window.location.origin, {
                mode: 'grammar',
                title,
                handle: next,
                percent: percentage,
                senderCorrect: score,
                senderTotal: grades.length,
                senderSeconds: attemptSeconds.current,
                lesson: {
                  mode: 'grammar',
                  title,
                  level,
                  exercise,
                  topic: savedTopic,
                  items: items.map(storedItem),
                },
              }),
            }}
            onReview={() => setCelebrate(false)}
            onNew={() => {
              setCelebrate(false);
              if (launch?.task) onBack?.();
              else {
                setFromSaved(false);
                persistedIdRef.current = null;
                pendingRecordRef.current = null;
                setPhase('setup');
              }
            }}
          />
        )}
        <div className="phase2-lift mt-4 rounded-xl bg-white p-6 shadow-lg dark:bg-slate-800">
          <h1 className="text-center text-3xl font-bold">{title}</h1>
          <SavedSetNote fromSaved={fromSaved} saveNote={saveNote} />
          {!celebrate && (
            <>
              <div className="mt-3 flex justify-center">
                <Mascot id={resultMascotId(score, grades.length, percentage)} size="md" />
              </div>
              <p className="mascot-encourage">{resultEncouragement(score, grades.length, percentage)}</p>
            </>
          )}
          <p className="mt-2 text-center text-xl">You scored {score} out of {grades.length} ({percentage}%)</p>
          <div className="mt-6 space-y-4">
            {grades.map((grade, gradeIndex) => (
              <div
                key={gradeIndex}
                className={`rounded-lg border p-4 ${grade.correct ? 'border-green-700 bg-green-50 dark:border-green-600 dark:bg-green-950' : 'border-red-700 bg-red-50 dark:border-red-600 dark:bg-red-950'}`}
              >
                <p className={`mb-2 font-semibold ${fontClass}`}>{gradeIndex + 1}. <LookupText text={grade.prompt} /></p>
                <div className="flex items-start">
                  {grade.correct ? (
                    <CheckCircleIcon className="mr-2 mt-0.5 h-5 w-5 shrink-0 text-green-700 dark:text-green-300" />
                  ) : (
                    <XCircleIcon className="mr-2 mt-0.5 h-5 w-5 shrink-0 text-red-700 dark:text-red-300" />
                  )}
                  <p className={fontClass}>Your answer: <LookupText text={grade.userAnswer} /></p>
                </div>
                <div className="mt-1 flex items-start">
                  <CheckCircleIcon className="mr-2 mt-0.5 h-5 w-5 shrink-0 text-green-700 dark:text-green-300" />
                  <p className={fontClass}>Correct answer: <LookupText text={grade.correctAnswer} /></p>
                </div>
                <p className={`mt-3 ${fontClass}`}><span className="font-semibold">Why: </span><LookupText text={grade.explanation} /></p>
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={retrySet}
            className="mt-8 w-full rounded-lg border-2 border-blue-800 bg-white py-3 text-lg font-bold text-blue-800 hover:bg-blue-50 dark:bg-slate-900 dark:text-blue-100 dark:hover:bg-slate-700"
          >
            Try this set again
          </button>
          <button
            type="button"
            onClick={() => {
              setFromSaved(false);
              persistedIdRef.current = null;
              pendingRecordRef.current = null;
              setPhase('setup');
            }}
            className="mt-3 w-full rounded-lg bg-blue-700 py-3 text-lg font-bold text-white hover:bg-blue-800"
          >
            Try another
          </button>
        </div>
      </div>
    );
  }

  if (phase === 'play' && current) {
    const placedNow = placed[index] ?? [];
    const answered = current.kind === 'choice' || current.kind === 'rewrite'
      ? Boolean(choices[index]?.trim())
      : current.kind === 'match'
        ? placedNow.length === current.left.length
        : placedNow.length === current.chunks.length;
    const orderState = current.kind === 'order'
      ? { placed: placedNow, pool: current.shuffled.filter((chunk) => !placedNow.includes(chunk.id)) }
      : null;
    const chosen = current.kind === 'order' && orderState ? placedTexts(orderState.placed, current.shuffled) : [];
    const matchPool = current.kind === 'match' ? current.shuffled.filter((text) => !placedNow.includes(text)) : [];
    const checkedGrade = checked ? playedGrade(current, choices[index] ?? '', placedNow) : null;
    const advanceLabel = grammarAdvanceLabel(checked, index >= items.length - 1);
    return (
      <div className="phase2-enter mx-auto w-full max-w-2xl">
        {onBack && <BackButton onClick={leaveGrammar} label={grammarBackLabel} />}
        <DictionaryPopup />
        <div className="phase2-lift mt-4 rounded-xl bg-white p-6 shadow-lg dark:bg-slate-800">
          <h1 className="text-center text-2xl font-bold">{title}</h1>
          <p className="grammar-meta">{grammarTopicLine(level, savedTopic)}</p>
          <SavedSetNote fromSaved={fromSaved} saveNote={saveNote} />
          <div ref={quizQuestion.ref} className="quiz-question">
            <p className="mt-4 text-base font-semibold">Question {index + 1} of {items.length}</p>
            <div className="mt-1 h-2.5 w-full rounded-full bg-slate-300 dark:bg-slate-600">
              <div className="h-2.5 rounded-full bg-blue-700" style={{ width: `${((index + 1) / items.length) * 100}%` }} />
            </div>
          </div>
          <p className="mt-4 text-sm font-bold uppercase tracking-wide text-blue-800 dark:text-blue-200">{grammarFormatLabel(current)}</p>
          {current.kind === 'choice' ? (
            <>
              <h2 className={`grammar-prompt mb-6 mt-3 font-semibold ${fontClass}`}><LookupText text={current.prompt} /></h2>
              <div className="space-y-3">
                {current.options.map((option, optionIndex) => {
                  const selectedOption = choices[index] === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      aria-pressed={selectedOption}
                      disabled={checked}
                      onClick={() => {
                        if (checked) return;
                        setChoices((currentChoices) => currentChoices.map((value, choiceIndex) => choiceIndex === index ? option : value));
                      }}
                      className={`quiz-option grammar-option w-full rounded-lg border-2 p-4 text-left ${fontClass} ${
                        selectedOption
                          ? 'border-blue-800 bg-blue-700 font-bold text-white dark:border-blue-200 dark:bg-blue-600'
                          : 'border-slate-400 bg-white text-slate-900 hover:bg-slate-100 dark:bg-slate-700 dark:text-slate-50 dark:hover:bg-slate-600'
                      }`}
                    >
                      <span className="font-semibold">{String.fromCharCode(65 + optionIndex)}.</span> {option}
                    </button>
                  );
                })}
              </div>
            </>
          ) : current.kind === 'rewrite' ? (
            <>
              <h2 className={`grammar-prompt mb-4 mt-3 font-semibold ${fontClass}`}><LookupText text={current.prompt} /></h2>
              <p className="text-base">Use this word: <span className="font-bold">{current.keyword}</span></p>
              <label className="mt-3 block text-sm font-semibold" htmlFor="grammar-rewrite">Type the new sentence</label>
              <textarea
                id="grammar-rewrite"
                value={choices[index] ?? ''}
                disabled={checked}
                rows={3}
                onChange={(event) => {
                  const next = event.target.value;
                  setChoices((currentChoices) => currentChoices.map((value, choiceIndex) => choiceIndex === index ? next : value));
                }}
                className={`mt-1 w-full rounded-lg border-2 border-slate-500 bg-white px-3 py-2 text-base text-slate-900 dark:border-slate-300 dark:bg-slate-900 dark:text-slate-50 ${fontClass}`}
              />
            </>
          ) : current.kind === 'match' ? (
            <>
              <h2 className={`grammar-prompt mb-4 mt-3 font-semibold ${fontClass}`}><LookupText text={current.prompt} /></h2>
              <p className="text-base">Tap an ending for each start, in order.</p>
              <ol className="mt-3 space-y-2">
                {current.left.map((part, partIndex) => (
                  <li key={part} className={`rounded-lg border-2 border-slate-300 px-3 py-2 dark:border-slate-500 ${fontClass}`}>
                    <span className="font-semibold">{partIndex + 1}.</span> <LookupText text={part} />
                    <span className="mt-1 block text-slate-700 dark:text-slate-200">{placedNow[partIndex] ? <LookupText text={placedNow[partIndex]} /> : 'Ending…'}</span>
                  </li>
                ))}
              </ol>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  disabled={checked || placedNow.length === 0}
                  onClick={() => setPlaced((currentPlaced) => currentPlaced.map((ids, placeIndex) => placeIndex === index ? ids.slice(0, -1) : ids))}
                  className="rounded-lg border-2 border-slate-700 px-4 py-2 text-base font-semibold disabled:opacity-50 dark:border-slate-200"
                >
                  Undo
                </button>
                <button
                  type="button"
                  disabled={checked || placedNow.length === 0}
                  onClick={() => setPlaced((currentPlaced) => currentPlaced.map((ids, placeIndex) => placeIndex === index ? [] : ids))}
                  className="rounded-lg border-2 border-slate-700 px-4 py-2 text-base font-semibold disabled:opacity-50 dark:border-slate-200"
                >
                  Reset
                </button>
              </div>
              <div className="mt-4 space-y-2">
                {matchPool.map((text) => (
                  <button
                    key={text}
                    type="button"
                    disabled={checked}
                    onClick={() => setPlaced((currentPlaced) => currentPlaced.map((ids, placeIndex) => placeIndex === index ? [...ids, text] : ids))}
                    className={`grammar-option w-full rounded-lg border-2 border-slate-400 bg-white px-4 py-3 text-left font-semibold hover:bg-slate-100 dark:border-slate-400 dark:bg-slate-700 dark:hover:bg-slate-600 ${fontClass}`}
                  >
                    {text}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              <h2 className={`grammar-prompt mb-4 mt-3 font-semibold ${fontClass}`}><LookupText text={current.prompt} /></h2>
              <p className="text-base">Tap the parts in the right order.</p>
              <div className="mt-3 min-h-16 rounded-lg border-2 border-dashed border-slate-400 p-3 dark:border-slate-500">
                {chosen.length === 0 && <p className="text-slate-600 dark:text-slate-300">Your order will appear here.</p>}
                <ol className="space-y-2">
                  {chosen.map((text, partIndex) => (
                    <li key={`${partIndex}-${text}`} className={`rounded-lg bg-slate-100 px-3 py-2 dark:bg-slate-700 ${fontClass}`}>
                      <span className="font-semibold">{partIndex + 1}.</span> <LookupText text={text} />
                    </li>
                  ))}
                </ol>
              </div>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (checked || !orderState) return;
                    const next = undoChunk(orderState, current.shuffled);
                    setPlaced((currentPlaced) => currentPlaced.map((ids, placeIndex) => placeIndex === index ? next.placed : ids));
                  }}
                  disabled={checked || !orderState?.placed.length}
                  className="rounded-lg border-2 border-slate-700 px-4 py-2 text-base font-semibold disabled:opacity-50 dark:border-slate-200"
                >
                  Undo
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (checked) return;
                    const next = resetOrder(current.shuffled);
                    setPlaced((currentPlaced) => currentPlaced.map((ids, placeIndex) => placeIndex === index ? next.placed : ids));
                  }}
                  disabled={checked || !orderState?.placed.length}
                  className="rounded-lg border-2 border-slate-700 px-4 py-2 text-base font-semibold disabled:opacity-50 dark:border-slate-200"
                >
                  Reset
                </button>
              </div>
              <div className="mt-4 space-y-2">
                {orderState?.pool.map((chunk) => (
                  <button
                    key={chunk.id}
                    type="button"
                    disabled={checked}
                    onClick={() => {
                      if (checked || !orderState) return;
                      const next = placeChunk(orderState, chunk.id);
                      setPlaced((currentPlaced) => currentPlaced.map((ids, placeIndex) => placeIndex === index ? next.placed : ids));
                    }}
                    className={`grammar-option w-full whitespace-normal break-words rounded-lg border-2 border-slate-400 bg-white px-4 py-3 text-left font-semibold hover:bg-slate-100 dark:border-slate-400 dark:bg-slate-700 dark:hover:bg-slate-600 ${fontClass}`}
                  >
                    {chunk.text}
                  </button>
                ))}
              </div>
            </>
          )}
          {!checked && (
            <button
              type="button"
              onClick={goNext}
              disabled={!checked && !answered}
              className="quiz-advance mt-8 w-full rounded-lg bg-green-700 py-3 text-lg font-bold text-white hover:bg-green-800 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-700"
            >
              {advanceLabel}
            </button>
          )}
          {checked && checkedGrade && (
            <AnswerFeedback
              resetKey={index}
              correct={checkedGrade.correct}
              verdict={current.kind === 'choice'
                ? answerStatus(checkedGrade.correct, current.correctAnswer)
                : checkedGrade.correct
                  ? 'Correct.'
                  : `Incorrect. ${checkedGrade.correctAnswer}`}
              actionLabel={advanceLabel}
              onAction={goNext}
            >
              <p className="mt-2"><span className="font-semibold">Why: </span>{current.explanation}</p>
              <SpanishWhy text={`${checkedGrade.correct ? 'Correct.' : 'Incorrect.'} ${current.explanation}`} />
            </AnswerFeedback>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="phase2-enter mx-auto w-full max-w-2xl">
      {onBack && <BackButton onClick={leaveGrammar} label={grammarBackLabel} />}
      <div className="mascot-header justify-start">
        {!busy && <Mascot id={sectionHeaderMascotId('grammar')} size="sm" loading="eager" />}
        <h1 className="mascot-header-copy text-3xl font-bold">Grammar</h1>
      </div>
      <p className="mt-2 text-base text-slate-800 dark:text-slate-100">Practice grammar with {GRAMMAR_ITEM_COUNT} short exercises. One set uses one free lesson.</p>
      <fieldset className="mt-6">
        <legend className="text-base font-semibold">Level</legend>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {LEVELS.map((item) => (
            <button key={item} type="button" aria-pressed={level === item} onClick={() => setLevel(item)} className={choiceClass(level === item)}>
              {item}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset className="mt-6">
        <legend className="text-base font-semibold">Exercise</legend>
        <div className="mt-2 grid gap-2">
          {EXERCISES.map((item) => (
            <button key={item.id} type="button" aria-pressed={exercise === item.id} onClick={() => setExercise(item.id)} className={`${choiceClass(exercise === item.id)} text-left`}>
              {item.label}
            </button>
          ))}
        </div>
        <p className="mt-2 text-base text-slate-700 dark:text-slate-200">{selected.hint}</p>
      </fieldset>
      <label className="mt-6 block text-base font-semibold" htmlFor="grammar-topic">Topic</label>
      <input
        id="grammar-topic"
        value={topic}
        onChange={(event) => setTopic(event.target.value)}
        placeholder="Any topic (optional)"
        maxLength={80}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        className="mt-1 w-full rounded-lg border-2 border-slate-500 bg-white px-3 py-2.5 text-base text-slate-900 dark:border-slate-300 dark:bg-slate-800 dark:text-slate-50"
      />
      <p className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-50" role="status">
        {customTopicAllowanceLine(customTopicsLeft)}
      </p>
      <p className="mt-1 text-base text-slate-700 dark:text-slate-200">
        Leave this empty to use any topic. A topic you type is created just for you.
      </p>
      {(limitNotice || freeBlocked) && onPlans && <FreeLimitNotice onPlans={onPlans} />}
      {error && <p className="mt-4 text-base text-red-800 dark:text-red-300" role="alert">{error}</p>}
      <button
        type="button"
        onClick={() => { void start(); }}
        disabled={busy}
        className="choice-pill mt-6 w-full rounded-lg bg-blue-700 py-3 text-lg font-bold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-700"
      >
        Start exercises
      </button>
      {busy && loadingStartedAt != null && (
        <Loader
          startedAt={loadingStartedAt}
          estimateSeconds={LOAD_ESTIMATE_SECONDS}
          note="Writing your exercises..."
          onCancel={() => abortRef.current?.abort()}
          practiceType="grammar"
        />
      )}
    </div>
  );
}
