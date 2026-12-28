import { useEffect, useMemo, useRef, useState } from 'react';
import { getSupabase } from '../auth';
import { type GrammarItem } from '../grammarSet';
import { challengeSenderNote, challengeShareOpen, resultComparison, type ShareCard } from '../shareChallenge';
import {
  answerMatchesShareStep,
  grammarItemFromShare,
  shareFeedbackLine,
  shareStepCorrectAnswer,
  shareStepUserAnswer,
} from '../shareGrammar';
import { ShareFunnel } from './ShareFunnel';
import { ShareGrammarQuestion } from './ShareGrammarQuestion';
import { recordScoredLesson } from '../legendsRecord';
import { saveTestResult } from '../studyStore';
import { holdScroll } from '../holdScroll';
import { ClipPlayer } from './SoundBox';
import { AnswerFeedback } from './AnswerFeedback';
import { useQuizQuestionAnchor } from '../scrollQuiz';
import { useRetroTheme } from '../retroTheme';
import { shareLevelBadge, shareMissDrafts, stashShareWords } from '../shareGuest';
import { ShareCreateCta, ShareGuestOffer, ShareLevelBadge } from './ShareConvert';
import { Mascot } from './Mascot';
import { DialogueLines } from './DialogueLines';

type Step = {
  part: 'reading' | 'listening' | 'grammar';
  prompt: string;
  options: string[];
  answer: string;
  explanation: string;
  order: boolean;
  typed?: boolean;
  keyword?: string;
  matchLeft?: string[];
  grammar?: GrammarItem;
};

function shareAnswerMatches(step: Step, given: string): boolean {
  return answerMatchesShareStep(step, given);
}

function moved(chunks: string[]): string[] {
  if (chunks.length < 2) return chunks;
  return [...chunks.slice(1), chunks[0]];
}

function stepsFrom(card: ShareCard): Step[] {
  const lesson = card.lesson;
  const reading = lesson.reading && typeof lesson.reading === 'object' ? lesson.reading as Record<string, unknown> : null;
  const listening = lesson.listening && typeof lesson.listening === 'object' ? lesson.listening as Record<string, unknown> : null;
  const grammar = lesson.grammar && typeof lesson.grammar === 'object' ? lesson.grammar as Record<string, unknown> : null;
  const steps: Step[] = [];
  const addQuiz = (part: 'reading' | 'listening', quiz: unknown) => {
    if (!Array.isArray(quiz)) return;
    for (const entry of quiz) {
      if (!entry || typeof entry !== 'object') continue;
      const item = entry as Record<string, unknown>;
      steps.push({
        part,
        prompt: String(item.question ?? ''),
        options: Array.isArray(item.options) ? item.options.map((option) => String(option)) : [],
        answer: String(item.correctAnswer ?? ''),
        explanation: String(item.explanation ?? ''),
        order: false,
      });
    }
  };
  addQuiz('reading', reading?.quiz);
  addQuiz('listening', listening?.quiz);
  if (Array.isArray(grammar?.items)) {
    for (const entry of grammar.items as Record<string, unknown>[]) {
      const grammar = grammarItemFromShare(entry);
      if (grammar) {
        steps.push({
          part: 'grammar',
          prompt: grammar.prompt,
          options: [],
          answer: shareStepCorrectAnswer({ grammar, answer: '' }),
          explanation: grammar.explanation,
          order: false,
          grammar,
        });
        continue;
      }
      if (entry.kind === 'order' && Array.isArray(entry.chunks)) {
        const chunks = entry.chunks.map((chunk) => String(chunk));
        steps.push({
          part: 'grammar',
          prompt: String(entry.prompt ?? ''),
          options: moved(chunks),
          answer: chunks.join(' '),
          explanation: String(entry.explanation ?? ''),
          order: true,
        });
        continue;
      }
      if (entry.kind === 'rewrite') {
        steps.push({
          part: 'grammar',
          prompt: String(entry.prompt ?? ''),
          options: [],
          answer: String(entry.correctAnswer ?? ''),
          explanation: String(entry.explanation ?? ''),
          order: false,
          typed: true,
          keyword: String(entry.keyword ?? ''),
        });
        continue;
      }
      if (entry.kind === 'match' && Array.isArray(entry.left) && Array.isArray(entry.right)) {
        const right = entry.right.map((part) => String(part));
        steps.push({
          part: 'grammar',
          prompt: String(entry.prompt ?? 'Match the halves.'),
          options: moved(right),
          answer: right.join('\n'),
          explanation: String(entry.explanation ?? ''),
          order: true,
          matchLeft: entry.left.map((part) => String(part)),
        });
        continue;
      }
      steps.push({
        part: 'grammar',
        prompt: String(entry.prompt ?? ''),
        options: Array.isArray(entry.options) ? entry.options.map((option) => String(option)) : [],
        answer: String(entry.correctAnswer ?? ''),
        explanation: String(entry.explanation ?? ''),
        order: false,
      });
    }
  }
  return steps;
}

function partLabel(part: Step['part']): string {
  if (part === 'listening') return 'Listening';
  if (part === 'grammar') return 'Grammar';
  return 'Reading';
}

/** A shared daily challenge. It never starts or submits an official attempt. */
export function ChallengeSharePlay({ card }: { card: ShareCard }) {
  const retro = useRetroTheme();
  const quizQuestion = useQuizQuestionAnchor();
  const day = String(card.lesson.day ?? '');
  const level = String(card.lesson.level ?? '');
  const open = challengeShareOpen(day);
  const steps = useMemo(() => stepsFrom(card), [card]);
  const [signedIn, setSignedIn] = useState(false);
  const [authKnown, setAuthKnown] = useState(false);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<string[]>([]);
  const [draft, setDraft] = useState<string[]>([]);
  const [started, setStarted] = useState(false);
  const [finished, setFinished] = useState(false);
  const [transcriptOpen, setTranscriptOpen] = useState(true);
  const [seconds, setSeconds] = useState(0);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioNote, setAudioNote] = useState<string | null>(null);
  const [progressNote, setProgressNote] = useState<string | null>(null);
  const attemptStart = useRef<number | null>(null);
  const recorded = useRef(false);
  const reading = card.lesson.reading && typeof card.lesson.reading === 'object' ? card.lesson.reading as Record<string, unknown> : null;
  const listening = card.lesson.listening && typeof card.lesson.listening === 'object' ? card.lesson.listening as Record<string, unknown> : null;
  const story = String(reading?.story ?? '');
  const heard = listening && Array.isArray(listening.dialogue) && listening.dialogue.length > 0
    ? (listening.dialogue as { speaker: string; line: string }[]).map((turn) => `${turn.speaker}: ${turn.line}`).join('\n')
    : String(listening?.story ?? '');
  const note = challengeSenderNote({
    handle: card.handle,
    correct: card.senderCorrect,
    total: card.senderTotal,
    seconds: card.senderSeconds,
    percent: card.percent,
  });

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) return undefined;
    let ignore = false;
    void supabase.auth.getSession().then(({ data }) => {
      if (ignore) return;
      setSignedIn(Boolean(data.session?.user));
      setAuthKnown(true);
    });
    return () => { ignore = true; };
  }, []);

  useEffect(() => {
    if (!getSupabase()) setAuthKnown(true);
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const bankId = typeof listening?.bankId === 'string' ? listening.bankId : '';
    if (!bankId) {
      setAudioNote('This listening exercise has no audio yet.');
      return undefined;
    }
    let ignore = false;
    void fetch('/api/share-listening-audio', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bankId }),
    }).then(async (response) => {
      const data = await response.json().catch(() => ({})) as { audioUrl?: string };
      if (ignore) return;
      if (typeof data.audioUrl === 'string' && data.audioUrl.startsWith('http')) setAudioUrl(data.audioUrl);
      else setAudioNote('The audio could not be opened. Try the link again.');
    }).catch(() => {
      if (!ignore) setAudioNote('The audio could not be opened. Try the link again.');
    });
    return () => { ignore = true; };
  }, [open, listening]);

  useEffect(() => {
    if (!finished || !signedIn || recorded.current || steps.length === 0) return;
    recorded.current = true;
    const score = steps.filter((step, place) => shareAnswerMatches(step, answers[place] ?? '')).length;
    const wrongAnswers = steps.flatMap((step, place) => (
      shareAnswerMatches(step, answers[place] ?? '') ? [] : [{
        question: step.prompt,
        userAnswer: shareStepUserAnswer(step, answers[place] || ''),
        correctAnswer: shareStepCorrectAnswer(step),
      }]
    ));
    void saveTestResult({
      level,
      topic: 'Daily challenge',
      title: 'Daily challenge',
      score,
      total: steps.length,
      mode: 'reading',
      wrongAnswers,
    }).then((saved) => {
      if (!saved.ok) {
        recorded.current = false;
        setProgressNote('Could not save this score.');
        return;
      }
      for (const part of ['reading', 'listening', 'grammar'] as const) {
        const group = steps.flatMap((step, place) => (step.part === part ? [{ step, place }] : []));
        if (!group.length) continue;
        const partScore = group.filter((item) => shareAnswerMatches(item.step, answers[item.place] ?? '')).length;
        void recordScoredLesson(part, group.map((item) => `${item.step.prompt}\n${item.step.answer}`), partScore, group.length);
      }
      setProgressNote('Saved to your progress. This is not your daily attempt.');
    });
  }, [finished, signedIn, steps, answers, level]);

  if (!open) {
    return (
      <main className="mx-auto min-h-screen max-w-xl px-4 py-8">
        <a href="https://dailyenglishtest.es" className="text-sm font-bold text-blue-800 underline dark:text-blue-200">Daily English Test</a>
        <h1 className="mt-3 text-2xl font-bold">This challenge has ended</h1>
        <p className="mt-3 text-base">A new challenge starts at midnight in Madrid. This link was for {day}{level ? ` at ${level}` : ''}.</p>
        <a href="/daily-challenge" className="mt-4 block w-full rounded-lg bg-blue-700 px-4 py-3 text-center text-lg font-bold text-white">Open today's challenge</a>
        <a href="/" className="mt-3 block w-full whitespace-normal break-words rounded-lg border-2 border-slate-900 px-4 py-3 text-center text-lg font-bold leading-snug text-slate-900 dark:border-slate-100 dark:text-slate-50">
          For more practice, go to dailyenglishtest.es
        </a>
      </main>
    );
  }

  if (steps.length === 0) {
    return (
      <main className="mx-auto min-h-screen max-w-xl px-4 py-8">
        <h1 className="text-2xl font-bold">This link is not valid</h1>
        <p className="mt-3 text-base">Ask the sender to share the challenge again.</p>
      </main>
    );
  }

  const step = steps[index];
  const locked = answers.length === index + 1;
  const score = steps.filter((item, place) => shareAnswerMatches(item, answers[place] ?? '')).length;
  const yours = Math.round((score / steps.length) * 100);
  const missedWords = shareMissDrafts(steps.map((item, place) => ({
    correct: shareAnswerMatches(item, answers[place] ?? ''),
    keyword: item.keyword,
    answer: item.answer,
    explanation: item.explanation,
    prompt: item.prompt,
    sourceType: item.part === 'reading' || item.part === 'listening' ? item.part : '',
  })), {
    sourceType: '',
    lessonTitle: 'Daily challenge',
    topic: '',
    level: typeof card.lesson.level === 'string' ? card.lesson.level : '',
  });
  const begin = () => {
    if (attemptStart.current == null) attemptStart.current = Date.now();
    setStarted(true);
  };
  const choose = (option: string) => {
    if (!step.order) {
      setAnswers((current) => (current.length === index + 1 ? current : [...current, option]));
      return;
    }
    setDraft((current) => (current.includes(option) ? current : [...current, option]));
  };

  return (
    <main className="mx-auto min-h-screen max-w-xl px-4 py-6">
      <ShareFunnel authReady={authKnown} started={started} finished={finished} score={yours} signedIn={signedIn} />
      <div className="mascot-header items-center">
        <Mascot id="cassie-saludo" size="sm" loading="eager" />
        <a href="https://dailyenglishtest.es" className="mascot-header-copy text-sm font-bold text-blue-800 underline dark:text-blue-200">Daily English Test</a>
      </div>
      <div className="mt-2 flex items-start gap-3">
        <h1 className="min-w-0 flex-1 text-2xl font-bold leading-tight">Daily challenge</h1>
        <ShareLevelBadge label={shareLevelBadge(card.lesson.level)} />
      </div>
      <p className="mt-1 text-base">{level} · {day}</p>
      <p className="mt-3 text-lg font-semibold">{note}</p>
      {!signedIn && <p className="mt-2 text-base">You can do this exercise without an account. Your score stays on this device.</p>}
      {!started && (
        <button type="button" onClick={begin} className="mt-4 w-full rounded-lg bg-blue-700 py-3 text-lg font-bold text-white">
          Start questions
        </button>
      )}
      {started && !finished && step && (
        <section className="mt-4">
          {step.part === 'reading' && story && (
            <>
              <button type="button" aria-expanded={transcriptOpen} onClick={() => setTranscriptOpen((value) => !value)} className="mt-3 w-full rounded-lg border-2 border-slate-900 bg-white py-3 text-lg font-bold text-slate-900 dark:border-slate-100 dark:bg-slate-800 dark:text-slate-50">
                {transcriptOpen ? 'Hide text' : 'Show text'}
              </button>
              {transcriptOpen && <p className="mt-3 whitespace-pre-wrap text-lg leading-relaxed">{story}</p>}
            </>
          )}
          {step.part === 'listening' && (
            <>
              {audioUrl && !retro ? (
                <ClipPlayer
                  src={audioUrl}
                  note={audioNote}
                  transcript={heard}
                  transcriptOpen={transcriptOpen}
                  onToggleTranscript={heard ? () => setTranscriptOpen((value) => !value) : undefined}
                />
              ) : (
                <>
                  {audioUrl ? <audio className="mt-3 w-full" controls src={audioUrl} /> : null}
                  {audioNote ? <p className="mt-2 text-base">{audioNote}</p> : null}
                  {heard && (
                    <button type="button" aria-expanded={transcriptOpen} onClick={() => setTranscriptOpen((value) => !value)} className="mt-3 min-h-11 w-full rounded-lg border-2 border-slate-900 bg-white py-3 text-lg font-bold text-slate-900 dark:border-slate-100 dark:bg-slate-800 dark:text-slate-50">
                      {transcriptOpen ? 'Hide transcript' : 'Show transcript'}
                    </button>
                  )}
                </>
              )}
              {transcriptOpen && heard && (
                listening && Array.isArray(listening.dialogue) && listening.dialogue.length > 0 ? (
                  <DialogueLines
                    turns={(listening.dialogue as { speaker: string; line: string }[])}
                    className="mt-3 text-lg leading-relaxed"
                  />
                ) : (
                  <p className="mt-3 whitespace-pre-wrap text-lg leading-relaxed">{heard}</p>
                )
              )}
            </>
          )}
          <div ref={quizQuestion.ref} className="quiz-question">
            <p className="mt-4 text-base font-semibold">{partLabel(step.part)} · Question {index + 1} of {steps.length}</p>
          </div>
          {step.grammar ? (
            <ShareGrammarQuestion
              item={step.grammar}
              locked={locked}
              onCommit={(encoded) => setAnswers((current) => (current.length === index + 1 ? current : [...current, encoded]))}
            />
          ) : (
          <>
          <h2 className="mt-3 text-xl font-bold">{step.prompt}</h2>
          {step.keyword && <p className="mt-2 text-base">Use this word: <span className="font-bold">{step.keyword}</span></p>}
          {step.matchLeft && <ol className="mt-2 space-y-1 text-base">{step.matchLeft.map((part, partIndex) => <li key={part}>{partIndex + 1}. {part}</li>)}</ol>}
          {step.typed && (
            <>
              <textarea value={draft.join('')} rows={3} onChange={(event) => setDraft([event.target.value])} className="mt-3 w-full rounded-lg border-2 border-slate-900 bg-white px-3 py-2 text-base text-slate-900 dark:border-slate-100 dark:bg-slate-800 dark:text-slate-50" />
              <button type="button" aria-disabled={locked || !draft[0]?.trim()} onMouseDown={(event) => event.preventDefault()} onClick={() => holdScroll(() => { if (!locked && draft[0]?.trim()) setAnswers((current) => (current.length === index + 1 ? current : [...current, draft[0]])); })} className="mt-3 w-full rounded-lg bg-blue-700 py-3 text-lg font-bold text-white disabled:opacity-50">Check</button>
            </>
          )}
          {step.order && <p className="mt-2 text-base">{step.matchLeft ? 'Tap the endings in the same order.' : 'Tap the parts in the right order.'}</p>}
          {step.order && draft.length > 0 && <p className="mt-2 text-lg">{draft.join(' ')}</p>}
          <div className="mt-3 flex flex-col gap-2">
            {step.options.map((option) => {
              const picked = draft.includes(option);
              const revealed = locked && !step.order;
              const chosen = answers[index] === option;
              const state = !revealed
                ? (picked || chosen ? 'selected' : 'idle')
                : option === step.answer
                  ? 'correct'
                  : chosen
                    ? 'wrong'
                    : 'idle';
              return (
                <button
                  key={option}
                  type="button"
                  aria-pressed={picked || chosen}
                  data-share-choice={state}
                  aria-disabled={locked || picked}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => holdScroll(() => { if (!locked && !picked) choose(option); })}
                  className="share-option rounded-lg border-2 border-slate-900 bg-white px-4 py-3 text-left text-lg font-semibold text-slate-900 dark:border-slate-300 dark:bg-slate-700 dark:text-slate-50"
                >
                  {option}
                </button>
              );
            })}
          </div>
          {step.order && !locked && (
            <button type="button" aria-disabled={draft.length !== step.options.length} onMouseDown={(event) => event.preventDefault()} onClick={() => holdScroll(() => { if (draft.length === step.options.length) setAnswers((current) => (current.length === index + 1 ? current : [...current, step.matchLeft ? draft.join('\n') : draft.join(' ')])); })} className="mt-3 w-full rounded-lg bg-blue-700 py-3 text-lg font-bold text-white disabled:opacity-50">
              Check order
            </button>
          )}
          </>
          )}
          {locked && (
            <AnswerFeedback
              resetKey={`${step.part}-${index}`}
              correct={shareAnswerMatches(step, answers[index] ?? '')}
              verdict={shareFeedbackLine(step, answers[index] ?? '')}
              actionLabel={index + 1 === steps.length ? 'See your score' : 'Next'}
              onAction={() => {
                if (index + 1 >= steps.length) {
                  const elapsed = attemptStart.current == null ? 0 : Math.max(0, Math.round((Date.now() - attemptStart.current) / 1000));
                  setSeconds(elapsed);
                  setFinished(true);
                  return;
                }
                quizQuestion.scrollNext();
                setDraft([]);
                setIndex((current) => current + 1);
              }}
            >
              {step.explanation && <p className="mt-2">{step.explanation}</p>}
            </AnswerFeedback>
          )}
        </section>
      )}
      {finished && (
        <section className="mt-4">
          <h2 className="text-2xl font-bold">You scored {yours}%</h2>
          <p className="mt-2 text-lg">{resultComparison({
            handle: card.handle,
            yoursCorrect: score,
            yoursTotal: steps.length,
            yoursSeconds: seconds,
            senderCorrect: card.senderCorrect,
            senderTotal: card.senderTotal,
            senderSeconds: card.senderSeconds,
          })}</p>
          {signedIn ? (
            <p className="mt-2 text-base">{progressNote ?? 'Saving your score...'}</p>
          ) : (
            <>
            <p className="mt-2 text-base">This score is not saved, and it is not added to a scoreboard.</p>
            <ShareGuestOffer
              missed={missedWords}
              onSave={() => {
                stashShareWords(missedWords);
                window.location.assign('/#sign-in');
              }}
            />
            </>
          )}
          <p className="mt-2 text-base">This is not your daily attempt. Playing this link does not add a second score for today.</p>
          <ShareCreateCta />
        </section>
      )}
    </main>
  );
}
