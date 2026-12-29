import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { loadChallengeBoard, loadChallengePack, startChallenge, submitChallenge, type ChallengePack, type ChallengeQuiz } from '../dailyChallengeClient';
import { challengeRank, formatDuration, gradeGrammarItems, type ChallengeEntry, type ChallengeLevel, type ChallengeReportItem } from '../dailyChallenge';
import { weightedPercent } from '../scoreboard';
import { recordScoredLesson } from '../legendsRecord';
import { grammarShownAnswer, presentChunks, type GrammarItem } from '../grammarSet';
import { BackButton } from './BackButton';
import { LevelRuleNote } from './LevelRuleNote';
import { LEVEL_UNLOCKS_ENABLED } from '../levelUnlocks';
import { ChallengeRankTable } from './ChallengeRankTable';
import { ShareMenu } from './ShareMenu';
import { buildShareLink } from '../shareChallenge';
import { termKey } from '../vocabulary';
import { getVocabularyState, loadVocabulary, savedTermSet, saveVocabularyWord, subscribeVocabulary } from '../vocabularyStore';
import { holdScroll } from '../holdScroll';
import { ClipPlayer } from './SoundBox';
import { useRetroTheme } from '../retroTheme';
import { challengeMascotId, resultEncouragement } from '../mascot';
import { Mascot } from './Mascot';
import { DialogueLines } from './DialogueLines';

type PartId = 'reading' | 'listening' | 'grammar';

type PreviewPack = {
  day: string;
  level: ChallengeLevel;
  startedAt: string;
  reading: { title: string; topic: string; story: string; quiz: ChallengeQuiz[] };
  listening: { title: string; topic: string; audioUrl: string | null; quiz: ChallengeQuiz[] };
  grammar: { title: string; exercise: string; items: GrammarItem[] };
  words?: { term: string; meaning: string; sourceType: 'reading' | 'listening'; example: string }[];
  savedWords?: string[];
  result?: {
    correct: number;
    total: number;
    seconds: number;
    position: number | null;
    missing: boolean;
    report?: ChallengeReportItem[] | null;
  };
  ranking?: ChallengeEntry[];
};

function ChallengeWords({
  words,
  saved,
  level,
  readingTitle,
  listeningTitle,
  readingTopic,
  listeningTopic,
}: {
  words: { term: string; meaning: string; sourceType: 'reading' | 'listening'; example: string }[];
  saved: Set<string>;
  level: string;
  readingTitle: string;
  listeningTitle: string;
  readingTopic: string;
  listeningTopic: string;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const save = async (list: typeof words) => {
    setBusy('all');
    for (const word of list) {
      if (saved.has(termKey(word.term))) continue;
      await saveVocabularyWord({
        term: word.term,
        meaning: word.meaning,
        example: word.example,
        sourceType: word.sourceType,
        lessonTitle: word.sourceType === 'reading' ? readingTitle : listeningTitle,
        topic: word.sourceType === 'reading' ? readingTopic : listeningTopic,
        level,
      });
    }
    setBusy(null);
  };
  return (
    <section className="mt-3 border-2 border-slate-900 p-3" aria-label="Challenge vocabulary">
      <p className="font-bold">Words from this challenge</p>
      {words.length === 0 && <p className="mt-2">This challenge has no listed words in the text you read or heard.</p>}
      {words.length > 0 && (
        <button type="button" className="mt-2 min-h-11 border-2 border-slate-900 px-3 py-2 text-base font-bold" disabled={busy != null} onClick={() => { void save(words.filter((word) => !saved.has(termKey(word.term)))); }}>
          {busy ? 'Saving...' : 'Save all'}
        </button>
      )}
      <ul className="mt-3 flex list-none flex-col gap-3 p-0">
        {words.map((word) => {
          const already = saved.has(termKey(word.term));
          return (
            <li key={`${word.sourceType}-${word.term}`} className={`challenge-word border-2 border-slate-900 p-2${already ? ' is-saved' : ''}`}>
              <p className="font-bold">{word.term}</p>
              <p className="mt-1">{word.meaning}</p>
              <button
                type="button"
                className={`challenge-word-save mt-2 min-h-11 border-2 border-slate-900 px-3 py-2 text-base font-bold${already ? ' is-saved' : ''}`}
                disabled={already || busy != null}
                onClick={() => { void save([word]); }}
              >
                {already ? '✓ Saved' : 'Save'}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function ChallengeHeading({
  result,
  titleClass = 'text-2xl font-bold',
}: {
  result: { correct: number; total: number } | null;
  titleClass?: string;
}) {
  const percent = result && result.total > 0 ? Math.round((result.correct / result.total) * 100) : null;
  return (
    <div className="mascot-header mb-2 justify-start">
      <Mascot id={challengeMascotId(result ? { correct: result.correct, total: result.total, percent } : null)} size="sm" loading="eager" />
      <h1 className={`mascot-header-copy ${titleClass}`}>Daily challenge</h1>
    </div>
  );
}

function placeLabel(position: number): string {
  if (position === 1) return '1st';
  if (position === 2) return '2nd';
  if (position === 3) return '3rd';
  return `${position}th`;
}

function ChoiceList({
  name,
  options,
  value,
  onChange,
}: {
  name: string;
  options: string[];
  value: string;
  onChange: (next: string) => void;
}) {
  return (
    <div className="mt-2 flex flex-col gap-2">
      {options.map((option) => {
        const selected = value === option;
        return (
          <label
            key={option}
            className={`challenge-choice flex min-h-11 items-center gap-2 border-2 border-slate-900 bg-white px-3 py-2 text-base text-slate-900${selected ? ' is-selected' : ''}`}
          >
            <input type="radio" name={name} checked={selected} onMouseDown={(event) => event.preventDefault()} onChange={() => holdScroll(() => onChange(option))} />
            <span>{option}</span>
          </label>
        );
      })}
    </div>
  );
}

function partTitle(part: ChallengeReportItem['part']): string {
  return `${part[0].toUpperCase()}${part.slice(1)}`;
}

function ChallengeReview({ report }: { report: ChallengeReportItem[] }) {
  const [open, setOpen] = useState<Record<number, boolean>>({});
  const missed = report.flatMap((item, index) => (item.correct ? [] : [index]));
  const anyOpen = report.some((_, index) => open[index]);
  const expandMissed = () => {
    setOpen((current) => {
      const next = { ...current };
      missed.forEach((index) => {
        next[index] = true;
      });
      return next;
    });
  };
  return (
    <div className="challenge-review mt-4">
      <div className="challenge-review-tools">
        <button type="button" className="challenge-review-tool" onClick={expandMissed} disabled={missed.length === 0}>
          Expand missed
        </button>
        <button type="button" className="challenge-review-tool" onClick={() => setOpen({})} disabled={!anyOpen}>
          Collapse all
        </button>
      </div>
      <ol className="mt-3 flex list-none flex-col gap-3 p-0">
        {report.map((item, index) => {
          const expanded = Boolean(open[index]);
          const panelId = `challenge-review-${index}`;
          return (
            <li key={`${item.part}-${index}`} className={`challenge-review-item ${item.correct ? 'is-correct' : 'is-incorrect'}`}>
              <button
                type="button"
                className="challenge-review-toggle"
                aria-expanded={expanded}
                aria-controls={panelId}
                onClick={() => setOpen((current) => ({ ...current, [index]: !current[index] }))}
              >
                <span className="challenge-review-title">{index + 1}. {partTitle(item.part)}</span>
                <span className={`challenge-review-status ${item.correct ? 'is-correct' : 'is-incorrect'}`}>
                  {item.correct ? 'Correct ✓' : 'Incorrect ✗'}
                </span>
                <span className="challenge-review-chevron" aria-hidden="true">{expanded ? '▾' : '▸'}</span>
              </button>
              {expanded && (
                <div id={panelId} className="challenge-review-body">
                  <p>{item.question}</p>
                  <p className="mt-2">Your answer: {item.userAnswer}</p>
                  <p>Correct answer: {item.correctAnswer}</p>
                  <p className="font-bold">{item.correct ? 'Correct' : 'Incorrect'}</p>
                  {item.why && <p className="mt-2">Why: {item.why}</p>}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function DailyChallengePage({
  onBack,
  preview,
  startPart = null,
  handle = '',
  onHandle = () => {},
}: {
  onBack?: () => void;
  preview?: PreviewPack;
  startPart?: PartId | null;
  handle?: string;
  onHandle?: (handle: string) => void;
}) {
  const retro = useRetroTheme();
  const [pack, setPack] = useState<ChallengePack | null>(preview ? {
    ok: true,
    missing: false,
    day: preview.day,
    level: preview.level,
    startedAt: preview.startedAt,
    submitted: preview.result ? {
      correct: preview.result.correct,
      total: preview.result.total,
      seconds: preview.result.seconds,
      readingCorrect: 0,
      listeningCorrect: 0,
      grammarCorrect: 0,
      readingTotal: preview.reading.quiz.length,
      listeningTotal: preview.listening.quiz.length,
      grammarTotal: preview.grammar.items.length,
      position: preview.result.position,
      report: preview.result.report ?? null,
      answersStored: Boolean(preview.result.report?.length),
    } : null,
    reading: preview.reading,
    listening: preview.listening,
    grammar: preview.grammar,
    words: preview.words,
  } : null);
  const [message, setMessage] = useState<string | null>(null);
  const [open, setOpen] = useState<PartId | null>(startPart);
  const [readingAnswers, setReadingAnswers] = useState<string[]>([]);
  const [listeningAnswers, setListeningAnswers] = useState<string[]>([]);
  const [grammarAnswers, setGrammarAnswers] = useState<(string | string[])[]>([]);
  const [finished, setFinished] = useState<Record<PartId, boolean>>({ reading: false, listening: false, grammar: false });
  const [partScores, setPartScores] = useState<Record<PartId, number>>({ reading: 0, listening: 0, grammar: 0 });
  const [now, setNow] = useState(() => Date.now());
  const [saving, setSaving] = useState(false);
  const [localResult, setLocalResult] = useState<PreviewPack['result'] | null>(preview?.result ?? null);
  const [wordsOpen, setWordsOpen] = useState(false);
  const [transcriptOpen, setTranscriptOpen] = useState(false);
  const vocabState = useSyncExternalStore(subscribeVocabulary, getVocabularyState, getVocabularyState);
  const [ranking, setRanking] = useState<ChallengeEntry[]>(preview?.ranking ?? []);
  const [rankingMissing, setRankingMissing] = useState(false);

  useEffect(() => {
    if (preview) return undefined;
    let ignore = false;
    loadChallengePack().then((next) => {
      if (ignore) return;
      if (!next.ok) {
        setMessage(next.message);
        return;
      }
      setPack(next);
      if (next.submitted) {
        setLocalResult({
          correct: next.submitted.correct,
          total: next.submitted.total,
          seconds: next.submitted.seconds,
          position: next.submitted.position,
          missing: next.missing,
          report: next.submitted.report,
        });
      }
    }).catch(() => {
      if (!ignore) setMessage('The challenge could not be loaded.');
    });
    return () => { ignore = true; };
  }, [preview]);

  useEffect(() => {
    if (preview) return;
    void loadVocabulary();
  }, [preview]);

  useEffect(() => {
    if (preview) {
      setRanking(preview.ranking ?? []);
      setRankingMissing(false);
      return undefined;
    }
    if (!pack?.level) return undefined;
    let ignore = false;
    loadChallengeBoard(pack.level).then((next) => {
      if (ignore) return;
      setRanking(next.rows);
      setRankingMissing(next.missing);
    }).catch(() => {
      if (!ignore) setRankingMissing(true);
    });
    return () => { ignore = true; };
  }, [preview, pack?.level, localResult]);

  useEffect(() => {
    if (preview || rankingMissing || !localResult || localResult.position != null) return;
    const place = challengeRank(ranking);
    if (place == null) return;
    setLocalResult((current) => (current && current.position == null ? { ...current, position: place } : current));
  }, [preview, ranking, rankingMissing, localResult]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const startedAt = pack?.startedAt;
  useEffect(() => {
    if (preview || !pack || pack.choosing || pack.startedAt || !pack.day) return;
    const key = `daily-challenge-start:${pack.day}`;
    if (!localStorage.getItem(key)) localStorage.setItem(key, new Date().toISOString());
  }, [pack, preview]);

  const clockStart = startedAt || (pack ? localStorage.getItem(`daily-challenge-start:${pack.day}`) : null);
  const liveSeconds = clockStart ? Math.max(0, Math.floor((now - Date.parse(clockStart)) / 1000)) : 0;
  const orderSeeds = useMemo(() => pack?.day ?? 'day', [pack?.day]);

  const [picked, setPicked] = useState<ChallengeLevel>('B1');
  const [starting, setStarting] = useState(false);
  const begin = async (level: ChallengeLevel) => {
    if (preview) return;
    setStarting(true);
    const next = await startChallenge(level);
    setStarting(false);
    if (!next.ok) {
      setMessage(next.message ?? 'The challenge could not be started.');
      return;
    }
    setPack(next);
  };

  if (!pack) {
    return (
      <div className="challenge-flow">
        {onBack && <BackButton onClick={onBack} />}
        <ChallengeHeading result={null} titleClass="" />
        <p className="mt-3">{message ?? 'Loading today’s challenge...'}</p>
      </div>
    );
  }

  const levelChoices = (
    <fieldset className="mt-4">
      <legend className="text-base font-semibold">Level</legend>
      <div className="mt-2 grid grid-cols-3 gap-2" role="group" aria-label="Daily challenge level">
        {(['B1', 'B2', 'C1'] as const).map((id) => {
          const locked = LEVEL_UNLOCKS_ENABLED && ((id === 'B2' && pack.b2Open === false) || (id === 'C1' && pack.c1Open === false));
          const selected = (pack.choosing ? picked : pack.level) === id;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={selected}
              disabled={locked || !pack.choosing || starting}
              onClick={() => setPicked(id)}
              className={`min-h-11 rounded-lg border-2 py-3 text-lg font-bold ${selected ? 'border-blue-800 bg-blue-700 text-white' : 'border-slate-500 bg-white text-slate-900 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-300 dark:bg-slate-800 dark:text-slate-50'}`}
            >
              {id}
            </button>
          );
        })}
      </div>
      {LEVEL_UNLOCKS_ENABLED && <LevelRuleNote access={{ b1Passes: pack.b1Passes ?? 0, b2Passes: pack.b2Passes ?? 0 }} />}
    </fieldset>
  );

  if (pack.choosing) {
    const pickedLocked = LEVEL_UNLOCKS_ENABLED && ((picked === 'B2' && pack.b2Open === false) || (picked === 'C1' && pack.c1Open === false));
    return (
      <div className="challenge-flow">
        {onBack && <BackButton onClick={onBack} />}
        <ChallengeHeading result={null} />
        {levelChoices}
        <p className="mt-3 text-base">The clock starts when you choose today’s level.</p>
        {message && <p className="mt-3 text-base text-red-800 dark:text-red-300" role="alert">{message}</p>}
        <button
          type="button"
          disabled={starting || pickedLocked}
          onClick={() => { void begin(picked); }}
          className="mt-4 min-h-11 w-full rounded-lg bg-blue-700 py-3 text-lg font-bold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {starting ? 'Starting...' : 'Start today’s challenge'}
        </button>
      </div>
    );
  }

  const reading = pack.reading;
  const listening = pack.listening;
  const grammar = pack.grammar;
  const listeningText = (listening?.story?.trim()
    || (listening?.dialogue ?? [])
      .map((turn) => [turn.speaker, turn.line].filter(Boolean).join(': '))
      .filter(Boolean)
      .join('\n\n')) ?? '';
  if (!reading || !listening || !grammar) {
    return (
      <div className="challenge-flow">
        {onBack && <BackButton onClick={onBack} />}
        <ChallengeHeading result={null} titleClass="" />
        <p className="mt-3">{message ?? "Today's challenge is not ready yet."}</p>
      </div>
    );
  }

  const result = localResult;
  const allDone = finished.reading && finished.listening && finished.grammar;

  const finishReading = () => {
    if (readingAnswers.length < reading.quiz.length || readingAnswers.some((answer) => !answer)) return;
    const score = reading.quiz.reduce((sum, item, index) => sum + (readingAnswers[index] === item.correctAnswer ? 1 : 0), 0);
    setPartScores((current) => ({ ...current, reading: score }));
    setFinished((current) => ({ ...current, reading: true }));
    setOpen(null);
  };
  const finishListening = () => {
    if (listeningAnswers.length < listening.quiz.length || listeningAnswers.some((answer) => !answer)) return;
    const score = listening.quiz.reduce((sum, item, index) => sum + (listeningAnswers[index] === item.correctAnswer ? 1 : 0), 0);
    setPartScores((current) => ({ ...current, listening: score }));
    setFinished((current) => ({ ...current, listening: true }));
    setOpen(null);
  };
  const finishGrammar = () => {
    const complete = grammar.items.every((item, index) => {
      const answer = grammarAnswers[index];
      if (item.kind === 'order') return Array.isArray(answer) && answer.length === item.chunks.length;
      if (item.kind === 'match') return Array.isArray(answer) && answer.length === item.right.length;
      return typeof answer === 'string' && answer.trim().length > 0;
    });
    if (!complete) return;
    const score = gradeGrammarItems(grammar.items, grammarAnswers.map((answer) => (
      Array.isArray(answer) ? answer : String(answer ?? '')
    )));
    setPartScores((current) => ({ ...current, grammar: score }));
    setFinished((current) => ({ ...current, grammar: true }));
    setOpen(null);
  };

  const save = async () => {
    if (preview) return;
    setSaving(true);
    const saved = await submitChallenge({ reading: readingAnswers, listening: listeningAnswers, grammar: grammarAnswers });
    setSaving(false);
    if (!saved.ok) {
      setMessage(saved.message ?? 'The result could not be saved.');
      return;
    }
    let position = saved.position;
    if (!saved.missing) {
      const board = await loadChallengeBoard(pack.level);
      if (!board.missing) {
        setRanking(board.rows);
        setRankingMissing(false);
        position = challengeRank(board.rows) ?? position;
      }
    }
    setLocalResult({
      correct: saved.correct,
      total: saved.total,
      seconds: saved.missing ? liveSeconds : saved.seconds,
      position,
      missing: saved.missing,
      report: saved.report ?? null,
    });
    if (saved.recorded) {
      void recordScoredLesson('reading', reading.quiz.map((item) => `${item.question}\n${item.correctAnswer}`), saved.readingCorrect, saved.readingTotal);
      void recordScoredLesson('listening', listening.quiz.map((item) => `${item.question}\n${item.correctAnswer}`), saved.listeningCorrect, saved.listeningTotal);
      void recordScoredLesson('grammar', grammar.items.map((item) => (
        `${item.prompt}\n${grammarShownAnswer(item)}`
      )), saved.grammarCorrect, saved.grammarTotal);
    }
  };

  if (result) {
    const percent = weightedPercent(result.correct, result.total);
    return (
      <div className="challenge-flow">
        {onBack && <BackButton onClick={onBack} />}
        <ChallengeHeading result={{ correct: result.correct, total: result.total }} titleClass="" />
        {levelChoices}
        <p className="mt-2">{pack.level} · {pack.day}</p>
        <section className="mt-4 border-2 border-slate-900 bg-white p-4 text-slate-900" aria-label="Challenge result">
          <p className="text-3xl font-bold">You scored {result.correct} out of {result.total}{percent == null ? '' : ` (${percent}%)`}.</p>
          <p className="mascot-encourage text-left">{resultEncouragement(result.correct, result.total, percent)}</p>
          <button type="button" className="mt-3 min-h-11 border-2 border-slate-900 bg-white px-3 py-2 text-base font-bold" onClick={() => setWordsOpen((open) => !open)}>
            {wordsOpen ? 'Hide vocabulary' : 'View vocabulary'}
          </button>
          {wordsOpen && (
            <ChallengeWords
              words={pack.words ?? []}
              saved={preview?.savedWords ? new Set(preview.savedWords.map((term) => termKey(term))) : savedTermSet(vocabState.rows)}
              level={pack.level}
              readingTitle={pack.reading?.title ?? ''}
              listeningTitle={pack.listening?.title ?? ''}
              readingTopic={pack.reading?.topic ?? ''}
              listeningTopic={pack.listening?.topic ?? ''}
            />
          )}
          <p className="mt-2">Time {formatDuration(result.seconds)}.</p>
          {reading && listening && grammar && (
            <div className="mt-4">
              <ShareMenu
                handle={handle}
                onHandle={onHandle}
                linkFor={(next) => buildShareLink(window.location.origin, {
                  mode: 'challenge',
                  title: 'Daily challenge',
                  handle: next,
                  percent,
                  senderCorrect: result.correct,
                  senderTotal: result.total,
                  senderSeconds: result.seconds,
                  lesson: {
                    day: pack.day,
                    level: pack.level,
                    reading,
                    listening: {
                      title: listening.title,
                      topic: listening.topic,
                      story: listening.story ?? '',
                      dialogue: listening.dialogue ?? [],
                      quiz: listening.quiz,
                      bankId: listening.bankId,
                    },
                    grammar,
                  },
                })}
              />
            </div>
          )}
          {result.position != null ? (
            <p className="mt-2">You are {placeLabel(result.position)} at {pack.level} today.</p>
          ) : result.missing || rankingMissing ? (
            <p className="mt-2">Your place on the board will show after the database update.</p>
          ) : null}
          <p className="mt-3">This is practice. It is not a certificate.</p>
          {result.report?.length ? (
            <ChallengeReview report={result.report} />
          ) : result.missing ? (
            <p className="mt-3">The question-by-question report will be kept after the database update.</p>
          ) : null}
        </section>
        <ChallengeRankTable rows={ranking} level={pack.level} missing={rankingMissing} />
      </div>
    );
  }

  return (
    <div className="challenge-flow">
      {onBack && open == null && <BackButton onClick={onBack} />}
      {open != null && <BackButton onClick={() => setOpen(null)} />}
      {open == null && <ChallengeHeading result={null} />}
      {open === 'listening' && Array.isArray(listening.dialogue) && listening.dialogue.length > 0 && (
        <div className="mascot-header mb-2 justify-start">
          <Mascot id="cassie-listening-dialogo" size="sm" />
          <h1 className="mascot-header-copy text-2xl font-bold">Daily challenge</h1>
        </div>
      )}
      {open != null && !(open === 'listening' && Array.isArray(listening.dialogue) && listening.dialogue.length > 0) && (
        <h1 className="text-2xl font-bold">Daily challenge</h1>
      )}
      {levelChoices}
      <p className="mt-2 text-base">{pack.level} · {pack.day} · {formatDuration(liveSeconds)}</p>
      <p className="mt-2 text-sm">One scored attempt today. The clock starts when you choose the level and does not reset if you refresh.</p>
      {pack.missing && (
        <p className="mt-3 border-2 border-slate-900 bg-amber-100 px-3 py-2 text-base text-slate-900" role="note">
          The official attempt will be saved after the database update. You can still try today's three parts.
        </p>
      )}
      {open == null && (
        <div className="mt-4 flex flex-col gap-3">
          {([
            ['reading', 'Reading', reading.title, false, finished.reading],
            ['listening', 'Listening', listening.title, !finished.reading, finished.listening],
            ['grammar', 'Grammar', grammar.title, !finished.listening, finished.grammar],
          ] as const).map(([id, label, title, locked, done], index) => (
            <button
              key={id}
              type="button"
              disabled={locked}
              onClick={() => setOpen(id)}
              className="flex min-h-11 flex-col items-start border-2 border-slate-900 bg-white px-3 py-3 text-left text-slate-900 disabled:opacity-60"
            >
              <span className="text-lg font-bold">{index + 1}. {label}</span>
              <span className="text-base">{title}</span>
              <span className="text-sm">{done ? `Done · ${partScores[id]} correct` : locked ? 'Locked' : 'Ready'}</span>
            </button>
          ))}
          {allDone && !preview && (
            <button type="button" disabled={saving} onClick={() => { void save(); }} className="min-h-11 bg-blue-700 px-3 py-3 text-lg font-bold text-white disabled:opacity-60">
              {saving ? 'Saving...' : 'See result'}
            </button>
          )}
          <ChallengeRankTable rows={ranking} level={pack.level} missing={rankingMissing} />
        </div>
      )}
      {open === 'reading' && (
        <section className="mt-4" aria-label="Reading challenge">
          <h2 className="text-xl font-bold">{reading.title}</h2>
          <p className="mt-1 text-sm">{reading.topic}</p>
          <p className="mt-3 whitespace-pre-wrap text-base">{reading.story}</p>
          {reading.quiz.map((item, index) => (
            <fieldset key={item.question} className="mt-4">
              <legend className="text-base font-semibold">{index + 1}. {item.question}</legend>
              <ChoiceList name={`reading-${index}`} options={item.options} value={readingAnswers[index] ?? ''} onChange={(next) => {
                setReadingAnswers((current) => {
                  const copy = [...current];
                  copy[index] = next;
                  return copy;
                });
              }} />
            </fieldset>
          ))}
          <button type="button" onClick={finishReading} className="mt-4 min-h-11 w-full bg-blue-700 py-3 text-lg font-bold text-white">Finish reading</button>
        </section>
      )}
      {open === 'listening' && (
        <section className="mt-4" aria-label="Listening challenge">
          <h2 className="text-xl font-bold">{listening.title}</h2>
          <p className="mt-1 text-sm">{listening.topic}</p>
          {listening.audioUrl ? (
            retro ? <audio className="mt-3 w-full" controls src={listening.audioUrl} /> : (
              <ClipPlayer
                src={listening.audioUrl}
                transcript={listeningText}
                transcriptOpen={transcriptOpen}
                onToggleTranscript={listeningText ? () => setTranscriptOpen((open) => !open) : undefined}
              />
            )
          ) : (
            <p className="mt-3 text-base">The audio is not ready.</p>
          )}
          {retro && listeningText && (
            <button
              type="button"
              aria-expanded={transcriptOpen}
              onClick={() => setTranscriptOpen((open) => !open)}
              className="mt-3 min-h-11 w-full rounded-lg border-2 border-slate-900 bg-white py-3 text-lg font-bold text-slate-900"
            >
              {transcriptOpen ? 'Hide transcript' : 'Show transcript'}
            </button>
          )}
          {transcriptOpen && listeningText && (
            Array.isArray(listening.dialogue) && listening.dialogue.length > 0 ? (
              <DialogueLines turns={listening.dialogue} className="mt-3 text-base" />
            ) : (
              <p className="mt-3 whitespace-pre-wrap text-base">{listeningText}</p>
            )
          )}
          {listening.quiz.map((item, index) => (
            <fieldset key={item.question} className="mt-4">
              <legend className="text-base font-semibold">{index + 1}. {item.question}</legend>
              <ChoiceList name={`listening-${index}`} options={item.options} value={listeningAnswers[index] ?? ''} onChange={(next) => {
                setListeningAnswers((current) => {
                  const copy = [...current];
                  copy[index] = next;
                  return copy;
                });
              }} />
            </fieldset>
          ))}
          <button type="button" onClick={finishListening} className="mt-4 min-h-11 w-full bg-blue-700 py-3 text-lg font-bold text-white">Finish listening</button>
        </section>
      )}
      {open === 'grammar' && (
        <section className="mt-4" aria-label="Grammar challenge">
          <h2 className="text-xl font-bold">{grammar.title}</h2>
          {grammar.items.map((item, index) => (
            <fieldset key={item.prompt} className="mt-4">
              <legend className="text-base font-semibold">{index + 1}. {item.prompt}</legend>
              {item.kind === 'order' ? (
                <OrderAnswer
                  seed={`${orderSeeds}-${index}|${item.chunks.join('|')}`}
                  chunks={item.chunks}
                  display={item.shown}
                  value={Array.isArray(grammarAnswers[index]) ? grammarAnswers[index] as string[] : []}
                  onChange={(next) => {
                    setGrammarAnswers((current) => {
                      const copy = [...current];
                      copy[index] = next;
                      return copy;
                    });
                  }}
                />
              ) : item.kind === 'match' ? (
                <div>
                  <ol className="mt-2 space-y-1 text-base">
                    {item.left.map((part, partIndex) => <li key={part}>{partIndex + 1}. {part}</li>)}
                  </ol>
                  <p className="mt-2 text-sm">Tap the endings in the same order.</p>
                  <OrderAnswer
                    seed={`${orderSeeds}-match-${index}`}
                    chunks={item.right}
                    display={item.shown}
                    value={Array.isArray(grammarAnswers[index]) ? grammarAnswers[index] as string[] : []}
                    onChange={(next) => {
                      setGrammarAnswers((current) => {
                        const copy = [...current];
                        copy[index] = next;
                        return copy;
                      });
                    }}
                  />
                </div>
              ) : item.kind === 'rewrite' ? (
                <label className="mt-2 block text-base">
                  Use: <span className="font-bold">{item.keyword}</span>
                  <textarea
                    value={typeof grammarAnswers[index] === 'string' ? grammarAnswers[index] as string : ''}
                    rows={3}
                    onChange={(event) => {
                      const next = event.target.value;
                      setGrammarAnswers((current) => {
                        const copy = [...current];
                        copy[index] = next;
                        return copy;
                      });
                    }}
                    className="mt-1 w-full border-2 border-slate-900 bg-white px-3 py-2 text-base text-slate-900"
                  />
                </label>
              ) : (
                <ChoiceList
                  name={`grammar-${index}`}
                  options={item.options}
                  value={typeof grammarAnswers[index] === 'string' ? grammarAnswers[index] as string : ''}
                  onChange={(next) => {
                    setGrammarAnswers((current) => {
                      const copy = [...current];
                      copy[index] = next;
                      return copy;
                    });
                  }}
                />
              )}
            </fieldset>
          ))}
          <button type="button" onClick={finishGrammar} className="mt-4 min-h-11 w-full bg-blue-700 py-3 text-lg font-bold text-white">Finish grammar</button>
        </section>
      )}
    </div>
  );
}

function OrderAnswer({
  seed,
  chunks,
  display,
  value,
  onChange,
}: {
  seed: string;
  chunks: string[];
  display?: string[];
  value: string[];
  onChange: (next: string[]) => void;
}) {
  const shown = useMemo(() => {
    const ready = display && display.length === chunks.length && display.some((part, index) => part !== chunks[index]);
    return ready ? display : presentChunks(chunks, seed);
  }, [display, chunks, seed]);
  const remaining = shown.filter((chunk) => {
    const used = value.filter((item) => item === chunk).length;
    const have = chunks.filter((item) => item === chunk).length;
    return used < have;
  });
  return (
    <div className="mt-2">
      <p className="min-h-11 border-2 border-slate-900 bg-white px-3 py-2 text-base text-slate-900">{value.join(' ') || 'Tap the pieces in order.'}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {remaining.map((chunk, index) => (
          <button key={`${chunk}-${index}`} type="button" onClick={() => onChange([...value, chunk])} className="border-2 border-slate-900 bg-white px-3 py-2 text-base text-slate-900">
            {chunk}
          </button>
        ))}
      </div>
      {value.length > 0 && (
        <button type="button" onClick={() => onChange(value.slice(0, -1))} className="mt-2 text-sm font-semibold underline">Undo</button>
      )}
    </div>
  );
}
