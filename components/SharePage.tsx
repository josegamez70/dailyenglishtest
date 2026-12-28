import { useEffect, useMemo, useRef, useState } from 'react';
import { getSupabase } from '../auth';
import { recordScoredLesson } from '../legendsRecord';
import { ChallengeSharePlay } from './ChallengeSharePlay';
import { ShareGrammarQuestion } from './ShareGrammarQuestion';
import { decodeShare, resultComparison, senderResultLine, type ShareCard } from '../shareChallenge';
import { loadSharedExercise, logExerciseShareOpen } from '../shareStore';
import { shareOpenQuery } from '../shareOpens';
import { ShareFunnel } from './ShareFunnel';
import { presentChunks, presentOptions } from '../grammarSet';
import {
  answerMatchesShareStep,
  grammarItemFromShare,
  shareFeedbackLine,
  shareStepCorrectAnswer,
  shareStepUserAnswer,
} from '../shareGrammar';
import { saveLesson, saveTestResult } from '../studyStore';
import { holdScroll } from '../holdScroll';
import { noteShareKind } from '../signupSource';
import { ClipPlayer } from './SoundBox';
import { AnswerFeedback } from './AnswerFeedback';
import { useQuizQuestionAnchor } from '../scrollQuiz';
import { useRetroTheme } from '../retroTheme';
import { shareLevelBadge, shareMissDrafts, stashShareWords } from '../shareGuest';
import { ShareCreateCta, ShareGuestOffer, ShareLevelBadge } from './ShareConvert';
import type { GrammarItem } from '../grammarSet';
import { Mascot } from './Mascot';
import { DialogueLines } from './DialogueLines';

type Step = {
  prompt: string;
  options: string[];
  answer: string;
  explanation: string;
  order: boolean;
  typed?: boolean;
  keyword?: string;
  term?: string;
  matchLeft?: string[];
  grammar?: GrammarItem;
};

function shareAnswerMatches(step: Step, given: string): boolean {
  return answerMatchesShareStep(step, given);
}

function stepsFrom(card: ShareCard): Step[] {
  const lesson = card.lesson;
  if (card.mode === 'vocabulary' && Array.isArray(lesson.questions)) {
    return (lesson.questions as Record<string, unknown>[]).map((item) => ({
      prompt: String(item.prompt ?? ''),
      options: presentOptions(item.choices as string[], String(item.prompt ?? '')),
      answer: String(item.answer ?? ''),
      explanation: String(item.explanation ?? ''),
      order: false,
      term: String(item.term ?? ''),
    }));
  }
  if (card.mode === 'grammar' && Array.isArray(lesson.items)) {
    return (lesson.items as Record<string, unknown>[]).map((item) => {
      const grammar = grammarItemFromShare(item);
      if (grammar) {
        return {
          prompt: grammar.prompt,
          options: [],
          answer: shareStepCorrectAnswer({ grammar, answer: '' }),
          explanation: grammar.explanation,
          order: false,
          grammar,
        };
      }
      if (item.kind === 'order' && Array.isArray(item.chunks)) {
        const chunks = item.chunks as string[];
        return {
          prompt: String(item.prompt ?? ''),
          options: presentChunks(chunks, chunks.join('|')),
          answer: chunks.join(' '),
          explanation: String(item.explanation ?? ''),
          order: true,
        };
      }
      if (item.kind === 'rewrite') {
        return {
          prompt: String(item.prompt ?? ''),
          options: [],
          answer: String(item.correctAnswer ?? ''),
          explanation: String(item.explanation ?? ''),
          order: false,
          typed: true,
          keyword: String(item.keyword ?? ''),
        };
      }
      if (item.kind === 'match' && Array.isArray(item.left) && Array.isArray(item.right)) {
        const right = item.right as string[];
        return {
          prompt: String(item.prompt ?? 'Match the halves.'),
          options: presentChunks(right, (item.left as string[]).join('|')),
          answer: right.join('\n'),
          explanation: String(item.explanation ?? ''),
          order: true,
          matchLeft: item.left as string[],
        };
      }
      if (!Array.isArray(item.options)) {
        return {
          prompt: String(item.prompt ?? ''),
          options: [],
          answer: '',
          explanation: String(item.explanation ?? ''),
          order: false,
        };
      }
      return {
        prompt: String(item.prompt ?? ''),
        options: presentOptions(item.options as string[], String(item.prompt ?? item.question ?? '')),
        answer: String(item.correctAnswer ?? ''),
        explanation: String(item.explanation ?? ''),
        order: false,
      };
    });
  }
  if (Array.isArray(lesson.quiz)) {
    return (lesson.quiz as Record<string, unknown>[]).map((item) => ({
      prompt: String(item.question ?? ''),
      options: presentOptions((item.options as string[]) ?? [], String(item.question ?? '')),
      answer: String(item.correctAnswer ?? ''),
      explanation: String(item.explanation ?? ''),
      order: false,
    }));
  }
  return [];
}

function passage(card: ShareCard): string {
  const lesson = card.lesson;
  if (card.mode === 'grammar' || card.mode === 'vocabulary') return '';
  if (lesson.format === 'dialogue' && Array.isArray(lesson.dialogue) && lesson.dialogue.length > 0) {
    return (lesson.dialogue as { speaker: string; line: string }[]).map((turn) => `${turn.speaker}: ${turn.line}`).join('\n');
  }
  return String(lesson.story ?? '');
}

function shareDialogueTurns(card: ShareCard): { speaker: string; line: string }[] {
  const lesson = card.lesson;
  if (lesson.format !== 'dialogue' || !Array.isArray(lesson.dialogue)) return [];
  return (lesson.dialogue as { speaker?: string; line?: string }[])
    .map((turn) => ({ speaker: String(turn.speaker ?? '').trim(), line: String(turn.line ?? '').trim() }))
    .filter((turn) => turn.speaker && turn.line);
}

export function SharePage({ id = '' }: { id?: string }) {
  const retro = useRetroTheme();
  const quizQuestion = useQuizQuestionAnchor();
  const [card, setCard] = useState<ShareCard | null>(() => (id ? null : decodeShare(window.location.hash.replace(/^#/, ''))));
  const [loading, setLoading] = useState(Boolean(id));
  const [signedIn, setSignedIn] = useState(false);
  const [authKnown, setAuthKnown] = useState(false);
  const [progressNote, setProgressNote] = useState<string | null>(null);
  const [lessonNote, setLessonNote] = useState<string | null>(null);
  const recorded = useRef(false);
  const loggedOpen = useRef(false);
  const steps = useMemo(() => (card ? stepsFrom(card) : []), [card]);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<string[]>([]);
  const [draft, setDraft] = useState<string[]>([]);
  const [started, setStarted] = useState(false);
  const [finished, setFinished] = useState(false);
  const [transcriptOpen, setTranscriptOpen] = useState(true);
  const [recipientSeconds, setRecipientSeconds] = useState(0);
  const attemptStart = useRef<number | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioNote, setAudioNote] = useState<string | null>(null);

  useEffect(() => {
    if (!card) return;
    noteShareKind(id || 'hash', card.mode === 'challenge' ? 'daily_challenge' : 'exercise');
  }, [card, id]);

  useEffect(() => {
    if (!id) return undefined;
    let ignore = false;
    void loadSharedExercise(id).then((next) => {
      if (ignore) return;
      setCard(next);
      setLoading(false);
    });
    return () => { ignore = true; };
  }, [id]);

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
    const supabase = getSupabase();
    if (supabase) return undefined;
    setAuthKnown(true);
    return undefined;
  }, []);

  useEffect(() => {
    if (!card || !authKnown || loggedOpen.current || typeof window === 'undefined') return;
    const open = shareOpenQuery(window.location.search);
    if (!open) return;
    loggedOpen.current = true;
    void logExerciseShareOpen({ shareId: open.shareId, channel: open.channel, signedIn });
  }, [card, authKnown, signedIn]);

  useEffect(() => {
    if (!card || card.mode !== 'listening') return undefined;
    const savedLessonId = typeof card.lesson.savedLessonId === 'string' ? card.lesson.savedLessonId : '';
    const bankId = typeof card.lesson.bankId === 'string' ? card.lesson.bankId : '';
    const body = savedLessonId ? { savedLessonId } : bankId ? { bankId } : null;
    if (!body) {
      setAudioNote('This listening exercise has no audio yet.');
      return undefined;
    }
    let ignore = false;
    void fetch('/api/share-listening-audio', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }).then(async (response) => {
      const data = await response.json().catch(() => ({})) as { audioUrl?: string };
      if (ignore) return;
      if (typeof data.audioUrl === 'string' && data.audioUrl.startsWith('http')) setAudioUrl(data.audioUrl);
      else setAudioNote('The audio could not be opened. Try the link again.');
    }).catch(() => {
      if (!ignore) setAudioNote('The audio could not be opened. Try the link again.');
    });
    return () => { ignore = true; };
  }, [card]);

  useEffect(() => {
    if (!finished || !card || !signedIn || recorded.current) return;
    const scoredMode = card.mode === 'reading' || card.mode === 'listening' || card.mode === 'grammar' || card.mode === 'vocabulary'
      ? card.mode
      : null;
    if (!scoredMode || steps.length === 0) return;
    recorded.current = true;
    const score = steps.filter((step, place) => shareAnswerMatches(step, answers[place] ?? '')).length;
    const total = steps.length;
    const wrongAnswers = steps.flatMap((step, place) => (
      shareAnswerMatches(step, answers[place] ?? '') ? [] : [{
        question: step.prompt,
        userAnswer: shareStepUserAnswer(step, answers[place] || ''),
        correctAnswer: shareStepCorrectAnswer(step),
      }]
    ));
    const parts = steps.map((step) => `${step.prompt}\n${step.answer}`);
    const level = String(card.lesson.level ?? '');
    const topic = String(card.lesson.topic ?? card.title);
    const stored = scoredMode === 'vocabulary'
      ? Promise.resolve({ ok: true as const })
      : saveTestResult({ level, topic, title: card.title, score, total, mode: scoredMode, wrongAnswers });
    void stored.then((saved) => {
      if (!saved.ok) {
        recorded.current = false;
        setProgressNote('Could not save this score.');
        return;
      }
      void recordScoredLesson(scoredMode, parts, score, total);
      setProgressNote('Saved to your progress.');
    });
  }, [finished, signedIn, card, steps, answers]);

  if (loading) {
    return (
      <main className="mx-auto min-h-screen max-w-xl px-4 py-8">
        <p className="text-base">Loading...</p>
      </main>
    );
  }

  if (card?.mode === 'challenge') return <ChallengeSharePlay card={card} />;

  if (!card || steps.length === 0) {
    return (
      <main className="mx-auto min-h-screen max-w-xl px-4 py-8">
        <h1 className="text-2xl font-bold">This link is not valid</h1>
        <p className="mt-3 text-base">Ask the sender to share the exercise again.</p>
      </main>
    );
  }

  const text = passage(card);
  const dialogueTurns = shareDialogueTurns(card);
  const step = steps[index];
  const locked = answers.length === index + 1;
  const showPassage = card.mode === 'reading' || card.mode === 'listening';
  const challenge = senderResultLine({
    handle: card.handle,
    correct: card.senderCorrect,
    total: card.senderTotal,
    seconds: card.senderSeconds,
  });
  const beginAttempt = () => {
    if (attemptStart.current == null) attemptStart.current = Date.now();
  };
  if (!showPassage) beginAttempt();
  const score = steps.filter((item, place) => shareAnswerMatches(item, answers[place] ?? '')).length;
  const yours = steps.length ? Math.round((score / steps.length) * 100) : 0;
  const missedWords = shareMissDrafts(steps.map((item, place) => ({
    correct: shareAnswerMatches(item, answers[place] ?? ''),
    term: item.term,
    keyword: item.keyword,
    answer: item.answer,
    explanation: item.explanation,
    prompt: item.prompt,
  })), {
    sourceType: card.mode === 'reading' || card.mode === 'listening' ? card.mode : '',
    lessonTitle: card.title,
    topic: typeof card.lesson.topic === 'string' ? card.lesson.topic : '',
    level: typeof card.lesson.level === 'string' ? card.lesson.level : '',
  });

  const choose = (option: string) => {
    if (!step.order) {
      setAnswers((current) => (current.length === index + 1 ? current : [...current, option]));
      return;
    }
    setDraft((current) => (current.includes(option) ? current : [...current, option]));
  };

  const commitOrder = () => {
    if (draft.length !== step.options.length) return;
    setAnswers((current) => (current.length === index + 1 ? current : [...current, step.matchLeft ? draft.join('\n') : draft.join(' ')]));
  };

  return (
    <main className="mx-auto min-h-screen max-w-xl px-4 py-6">
      <ShareFunnel authReady={authKnown} started={showPassage ? started : answers.length > 0} finished={finished} score={yours} signedIn={signedIn} />
      <div className="mascot-header items-center">
        <Mascot id="cassie-saludo" size="sm" loading="eager" />
        <a href="https://dailyenglishtest.es" className="mascot-header-copy text-sm font-bold text-blue-800 underline dark:text-blue-200">Daily English Test</a>
      </div>
      <div className="mt-2 flex items-start gap-3">
        <h1 className="min-w-0 flex-1 text-2xl font-bold leading-tight">{card.title}</h1>
        <ShareLevelBadge label={shareLevelBadge(card.lesson.level)} />
      </div>
      <p className="mt-3 text-lg font-semibold">{challenge}</p>
      {!signedIn && <p className="mt-2 text-base">You can do this exercise without an account. Your score stays on this device.</p>}
      {!finished && card.mode === 'listening' && audioUrl && retro && (
        <audio className="mt-4 w-full" controls autoPlay src={audioUrl} />
      )}
      {!finished && card.mode === 'listening' && audioUrl && !retro && (
        <ClipPlayer
          src={audioUrl}
          autoPlay
          note={audioNote}
          transcript={text}
          transcriptOpen={transcriptOpen}
          onToggleTranscript={text ? () => setTranscriptOpen((open) => !open) : undefined}
        />
      )}
      {!finished && card.mode === 'listening' && audioNote && (retro || !audioUrl) && <p className="mt-2 text-base">{audioNote}</p>}
      {!finished && text && !(card.mode === 'listening' && audioUrl && !retro) && (
        <button
          type="button"
          aria-expanded={transcriptOpen}
          onClick={() => setTranscriptOpen((open) => !open)}
          className="mt-3 min-h-11 w-full rounded-lg border-2 border-slate-900 bg-white py-3 text-lg font-bold text-slate-900 dark:border-slate-100 dark:bg-slate-800 dark:text-slate-50"
        >
          {transcriptOpen ? 'Hide transcript' : 'Show transcript'}
        </button>
      )}
      {!finished && text && transcriptOpen && (
        dialogueTurns.length > 0 ? (
          <DialogueLines turns={dialogueTurns} className="mt-3 text-lg leading-relaxed" />
        ) : (
          <p className="mt-3 whitespace-pre-wrap text-lg leading-relaxed">{text}</p>
        )
      )}
      {showPassage && !started && (
        <button type="button" onClick={() => { beginAttempt(); setStarted(true); }} className="mt-4 w-full rounded-lg bg-blue-700 py-3 text-lg font-bold text-white">
          Start questions
        </button>
      )}
      {(started || !showPassage) && !finished && step && (
        <section className="mt-4">
          <div ref={quizQuestion.ref} className="quiz-question">
            <p className="text-base font-semibold">Question {index + 1} of {steps.length}</p>
          </div>
          {step.grammar ? (
            <ShareGrammarQuestion
              item={step.grammar}
              locked={locked}
              onCommit={(encoded) => setAnswers((current) => (current.length === index + 1 ? current : [...current, encoded]))}
            />
          ) : (
          <>
          <h2 className="mt-2 text-xl font-bold">{step.prompt}</h2>
          {step.keyword && <p className="mt-2 text-base">Use this word: <span className="font-bold">{step.keyword}</span></p>}
          {step.matchLeft && (
            <ol className="mt-2 space-y-1 text-base">
              {step.matchLeft.map((part, partIndex) => <li key={part}>{partIndex + 1}. {part}</li>)}
            </ol>
          )}
          {step.typed && (
            <textarea
              value={draft.join('')}
              rows={3}
              onChange={(event) => setDraft([event.target.value])}
              className="mt-3 w-full rounded-lg border-2 border-slate-900 bg-white px-3 py-2 text-base text-slate-900 dark:border-slate-100 dark:bg-slate-800 dark:text-slate-50"
            />
          )}
          {step.typed && (
            <button type="button" aria-disabled={locked || !draft[0]?.trim()} onMouseDown={(event) => event.preventDefault()} onClick={() => holdScroll(() => { if (!locked && draft[0]?.trim()) setAnswers((current) => (current.length === index + 1 ? current : [...current, draft[0]])); })} className="mt-3 w-full rounded-lg bg-blue-700 py-3 text-lg font-bold text-white disabled:opacity-50">
              Check
            </button>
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
            <button type="button" aria-disabled={draft.length !== step.options.length} onMouseDown={(event) => event.preventDefault()} onClick={() => holdScroll(commitOrder)} className="mt-3 w-full rounded-lg bg-blue-700 py-3 text-lg font-bold text-white disabled:opacity-50">
              Check order
            </button>
          )}
          </>
          )}
          {locked && (
            <AnswerFeedback
              resetKey={index}
              correct={shareAnswerMatches(step, answers[index] ?? '')}
              verdict={shareFeedbackLine(step, answers[index] ?? '')}
              actionLabel={index + 1 === steps.length ? 'See your score' : 'Next'}
              onAction={() => {
                if (index + 1 >= steps.length) {
                  const elapsed = attemptStart.current == null ? 0 : Math.max(0, Math.round((Date.now() - attemptStart.current) / 1000));
                  setRecipientSeconds(elapsed);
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
            yoursSeconds: recipientSeconds,
            senderCorrect: card.senderCorrect,
            senderTotal: card.senderTotal,
            senderSeconds: card.senderSeconds,
          })}</p>
          {(card.mode === 'listening' || card.mode === 'reading') && (
            <div className="mt-4">
              <h3 className="text-lg font-bold">{card.mode === 'listening' ? 'Listen again' : 'Read again'}</h3>
              {card.mode === 'listening' && audioUrl && (
                retro ? <audio className="mt-2 w-full" controls src={audioUrl} /> : <ClipPlayer src={audioUrl} />
              )}
              {card.mode === 'listening' && audioNote && <p className="mt-2 text-base">{audioNote}</p>}
              {text && (
                <>
                  <h3 className="mt-4 text-lg font-bold">{card.mode === 'listening' ? 'Transcript' : 'Text'}</h3>
                  {dialogueTurns.length > 0 ? (
                    <DialogueLines turns={dialogueTurns} className="mt-2 text-lg leading-relaxed" />
                  ) : (
                    <p className="mt-2 whitespace-pre-wrap text-lg leading-relaxed">{text}</p>
                  )}
                </>
              )}
            </div>
          )}
          <h3 className="mt-4 text-lg font-bold">Answers</h3>
          <ol className="mt-2 flex flex-col gap-3">
            {steps.map((item, place) => {
              const chosen = answers[place] || '';
              const right = shareAnswerMatches(item, chosen);
              const yoursText = shareStepUserAnswer(item, chosen);
              return (
                <li key={`${item.prompt}-${place}`} className={`rounded-lg border-2 p-3 ${right ? 'border-green-700 bg-green-100 text-slate-900' : 'border-red-700 bg-red-100 text-slate-900'}`}>
                  <p className="font-semibold">{place + 1}. {item.prompt}</p>
                  <p className="mt-1">Your answer: {yoursText || '—'}</p>
                  {!right && <p className="mt-1">Correct answer: {shareStepCorrectAnswer(item)}</p>}
                  {item.explanation && <p className="mt-1">{item.explanation}</p>}
                </li>
              );
            })}
          </ol>
          {signedIn ? (
            <>
              <p className="mt-2 text-base">{progressNote ?? 'Saving your score...'}</p>
              {card.mode !== 'vocabulary' && (
                <button
                  type="button"
                  onClick={() => {
                    void saveLesson(card.lesson, card.title).then((saved) => {
                      setLessonNote(saved.ok ? 'Saved to Saved lessons.' : 'Could not save this lesson.');
                    });
                  }}
                  className="mt-3 w-full rounded-lg border-2 border-slate-900 bg-white py-3 text-lg font-bold text-slate-900 dark:border-slate-100 dark:bg-slate-800 dark:text-slate-50"
                >
                  Save lesson
                </button>
              )}
              {lessonNote && <p className="mt-2 text-base">{lessonNote}</p>}
            </>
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
          <ShareCreateCta />
        </section>
      )}
    </main>
  );
}
