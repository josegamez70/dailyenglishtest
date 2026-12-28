import { useEffect, useRef, useState } from 'react';
import { AnswerFeedback } from './AnswerFeedback';
import { DefinedText, DictionaryPopup } from './DefinedText';
import {
  dailyShelfCard,
  fallbackDailyTape,
  groupVhsBank,
  mergeVhsBank,
  type VhsShelfCard,
} from '../dailyVhs';
import { loadArchivedDailyVhs, loadArchivedDailyVhsTape, loadDailyVhs } from '../dailyVhsClient';
import {
  dialogueText,
  gappedLine,
  tapeById,
  tapeImageSrc,
  type VhsLevel,
  type VhsTape,
  type VhsWord,
} from '../data/vhsTapes';
import { useQuizQuestionAnchor } from '../scrollQuiz';
import { loadVhsLineAudio, measureAudioMs } from '../vhsAudioClient';
import { shuffleChoices } from '../vhsChoices';
import { setVocabLessonContext, setVocabSignInHandler } from '../vocabulary';
import { saveVocabularyWord } from '../vocabularyStore';
import { stashShareWords, type ShareMissDraft } from '../shareGuest';
import { markVhsSeen, readVhsProgress, stampLabel, type VhsStamp } from '../vhsProgress';
import {
  cleanLookupWord,
  cueFromDurations,
  elapsedFromCue,
  formatVhsClock,
  rewindMs,
} from '../vhsPlayback';
import { resultEncouragement, resultMascotId, sectionHeaderMascotId } from '../mascot';
import { Mascot } from './Mascot';

type Act = 'shelf' | 'insert' | 'listen' | 'quiz' | 'grammar' | 'vocab';
type Filter = 'all' | VhsLevel;

const STEPS = ['1 Listening', '2 Quiz', '3 Grammar', '4 Vocab'];

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function TapeStill({
  tape,
  lazy,
  decorative,
}: {
  tape: Pick<VhsTape, 'id' | 'imageAlt' | 'coverId' | 'title' | 'accent'>;
  lazy?: boolean;
  decorative?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const src = tapeImageSrc(tape.id, tape.coverId);
  if (failed) {
    return (
      <span className="vhs-cover-fallback" style={{ background: tape.accent || '#1e293b' }} aria-hidden={decorative ? true : undefined}>
        <span className="vhs-cover-fallback-title">{tape.title}</span>
      </span>
    );
  }
  return (
    <img
      className="vhs-scene-photo"
      src={src}
      alt={decorative ? '' : tape.imageAlt}
      width={1280}
      height={720}
      loading={lazy ? 'lazy' : 'eager'}
      decoding="async"
      onError={() => setFailed(true)}
    />
  );
}

function SleeveButton({
  card,
  stamp,
  featured,
  onOpen,
}: {
  card: VhsShelfCard | VhsTape;
  stamp?: string;
  featured?: boolean;
  onOpen: () => void;
}) {
  const tape = 'turns' in card ? card : null;
  const view = tape
    ? dailyShelfCard(tape, tape.day || '')
    : card;
  return (
    <button type="button" className={`vhs-sleeve${featured ? ' vhs-sleeve-featured' : ''}`} onClick={onOpen}>
      <span className="vhs-cover">
        <span className="vhs-spine" style={{ background: view.accent }} />
        <TapeStill tape={{ id: view.id, imageAlt: view.imageAlt, coverId: view.coverId, title: view.title, accent: view.accent }} lazy={!featured} decorative />
        <span className="vhs-cover-film" aria-hidden="true" />
        <span className="vhs-cover-title">{view.title}</span>
      </span>
      <span className="vhs-sleeve-body">
        <h2>{view.title}</h2>
        <p className="vhs-meta">{view.place} · {view.genre} · {view.year}</p>
        <span className="vhs-badge">Level {view.level}</span>
        {view.day && <span className="vhs-badge vhs-badge-day">{view.day}</span>}
        {stamp && <span className="vhs-stamp">{stamp}</span>}
      </span>
    </button>
  );
}

function sessionWords(tape: VhsTape, tapped: string[]): VhsWord[] {
  const known = new Set(tape.words.map((word) => word.term.toLowerCase()));
  const extra = tapped
    .map((term) => cleanLookupWord(term))
    .filter((term) => term && !known.has(term.toLowerCase()))
    .filter((term, index, list) => list.findIndex((item) => item.toLowerCase() === term.toLowerCase()) === index)
    .slice(0, 6)
    .map((term) => ({
      term,
      meaning: 'A word you looked up in the scene.',
      quote: tape.turns.find((turn) => turn.line.toLowerCase().includes(term.toLowerCase()))?.line ?? term,
      note: 'You tapped this word in the subtitles.',
    }));
  return [...tape.words, ...extra];
}

function draftsFor(tape: VhsTape, words: VhsWord[]): ShareMissDraft[] {
  return words.map((word) => ({
    term: word.term,
    meaning: word.meaning,
    example: word.quote,
    sourceType: 'listening',
    lessonTitle: tape.title,
    topic: 'Video Club',
    level: tape.level,
  }));
}

export function VideoclubPage({
  signedIn,
  onHome,
}: {
  signedIn: boolean;
  onHome?: () => void;
}) {
  const [filter, setFilter] = useState<Filter>('all');
  const [stamps, setStamps] = useState<Record<string, VhsStamp>>(() => readVhsProgress());
  const [tape, setTape] = useState<VhsTape | null>(null);
  const [act, setAct] = useState<Act>('shelf');
  const [tapped, setTapped] = useState<string[]>([]);
  const [score, setScore] = useState(0);
  const [dailyTape, setDailyTape] = useState<VhsTape | null>(null);
  const [dailyNote, setDailyNote] = useState('');
  const [archiveCards, setArchiveCards] = useState<VhsShelfCard[]>([]);
  const [openingId, setOpeningId] = useState('');

  useEffect(() => {
    setVocabLessonContext({
      signedIn,
      sourceType: 'listening',
      lessonTitle: tape?.title ?? 'Video Club',
      topic: 'Video Club',
      level: tape?.level ?? '',
      story: tape ? dialogueText(tape) : '',
    });
    if (!signedIn) {
      setVocabSignInHandler(() => {
        window.location.assign('/#sign-in');
      });
    }
    return () => {
      /* ListenAct stops its own audio when it unmounts. */
      if (!signedIn) setVocabSignInHandler(null);
    };
  }, [signedIn, tape]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const [daily, archive] = await Promise.all([loadDailyVhs(), loadArchivedDailyVhs()]);
      if (cancelled) return;
      if (daily.tape) {
        setDailyTape(daily.tape);
        setDailyNote(daily.fallback ? 'Today\'s generated tape is not ready yet. This club pick is on while the new tape is prepared.' : '');
      } else {
        setDailyTape(fallbackDailyTape(daily.day || '2026-01-01'));
        setDailyNote('Today\'s tape is not ready yet. This club pick is on while the new tape is prepared.');
      }
      setArchiveCards(archive.cards);
      if (daily.fallback) {
        const delays = [4000, 12000, 24000];
        delays.forEach((delay) => {
          window.setTimeout(() => {
            if (cancelled) return;
            void loadDailyVhs().then((again) => {
              if (cancelled || !again.tape || again.fallback) return;
              setDailyTape(again.tape);
              setDailyNote('');
            });
          }, delay);
        });
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const bank = groupVhsBank(mergeVhsBank(archiveCards), filter);

  const openTape = (next: VhsTape) => {
    setTape(next);
    setTapped([]);
    setScore(0);
    setAct(prefersReducedMotion() ? 'listen' : 'insert');
    window.scrollTo({ top: 0 });
  };

  const openCard = async (card: VhsShelfCard) => {
    const curated = tapeById(card.id);
    if (curated) {
      openTape(curated);
      return;
    }
    if (dailyTape && dailyTape.id === card.id) {
      openTape(dailyTape);
      return;
    }
    if (!card.day) return;
    setOpeningId(card.id);
    const loaded = await loadArchivedDailyVhsTape(card.day);
    setOpeningId('');
    if (loaded.tape) openTape(loaded.tape);
  };

  const eject = () => {
    setTape(null);
    setAct('shelf');
    setStamps(readVhsProgress());
    window.scrollTo({ top: 0 });
  };

  return (
    <main className="vhs-page">
      <DictionaryPopup />
      {!signedIn && (
        <p className="vhs-note">
          <a href="/">Daily English Test</a>
          {' · '}
          <a href="/#sign-in">Sign in</a>
        </p>
      )}
      {act === 'shelf' && (
        <>
          <p className="vhs-kicker">Video Club</p>
          <div className="mascot-header justify-start">
            <Mascot id={sectionHeaderMascotId('videoclub')} size="sm" loading="eager" />
            <h1 className="mascot-header-copy vhs-title">VHS Video Club</h1>
          </div>
          <p className="vhs-lead">Play today&apos;s tape, then browse the club shelves. Watch the scene on the TV, then take the quiz, the grammar, and the words.</p>
          {onHome && (
            <p className="vhs-note">
              <button type="button" className="vhs-btn" onClick={onHome}>Back to home</button>
            </p>
          )}
          <section className="vhs-daily" aria-labelledby="vhs-daily-title">
            <h2 id="vhs-daily-title" className="vhs-shelf-title">Today&apos;s tape</h2>
            {dailyTape ? (
              <SleeveButton
                card={dailyTape}
                featured
                stamp={stamps[dailyTape.id] ? stampLabel(stamps[dailyTape.id]) : undefined}
                onOpen={() => openTape(dailyTape)}
              />
            ) : (
              <p className="vhs-note">Loading today&apos;s tape…</p>
            )}
            {dailyNote && dailyTape && <p className="vhs-note" role="status">{dailyNote}</p>}
          </section>
          <h2 className="vhs-shelf-title">The club shelves</h2>
          <p className="vhs-lead">Past daily tapes join these genre shelves the next day. The original twelve stay in the bank.</p>
          <div className="vhs-filters" role="group" aria-label="Level">
            {(['all', 'B1', 'B2', 'C1'] as const).map((level) => (
              <button
                key={level}
                type="button"
                className={`vhs-filter${filter === level ? ' vhs-filter-on' : ''}`}
                aria-pressed={filter === level}
                onClick={() => setFilter(level)}
              >
                {level === 'all' ? 'All' : level}
              </button>
            ))}
          </div>
          {bank.map((shelf) => (
            <section key={shelf.genre} className="vhs-genre" aria-labelledby={`vhs-genre-${shelf.genre.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}`}>
              <h3 id={`vhs-genre-${shelf.genre.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}`} className="vhs-genre-title">{shelf.genre}</h3>
              <div className="vhs-shelf">
                {shelf.tapes.map((item) => (
                  <SleeveButton
                    key={item.id}
                    card={item}
                    stamp={stamps[item.id] ? stampLabel(stamps[item.id]) : undefined}
                    onOpen={() => { void openCard(item); }}
                  />
                ))}
              </div>
            </section>
          ))}
          {openingId && <p className="vhs-note" role="status">Loading the tape…</p>}
        </>
      )}

      {tape && act !== 'shelf' && (
        <>
          <p className="vhs-kicker">{tape.title} · {tape.year}</p>
          <div className="vhs-steps" aria-label="Session">
            {STEPS.map((label, index) => {
              const current = act === 'insert' || act === 'listen' ? 0 : act === 'quiz' ? 1 : act === 'grammar' ? 2 : 3;
              return <span key={label} className={`vhs-step${current === index ? ' vhs-step-on' : ''}`}>{label}</span>;
            })}
          </div>
        </>
      )}

      {tape && act === 'insert' && (
        <InsertScene tape={tape} onDone={() => setAct('listen')} />
      )}

      {tape && act === 'listen' && (
        <ListenAct
          tape={tape}
          onTapWord={(word) => setTapped((current) => current.includes(word) ? current : [...current, word])}
          onQuiz={() => setAct('quiz')}
          onEject={eject}
        />
      )}

      {tape && act === 'quiz' && (
        <ChoiceAct
          title="Act 2 · Quiz"
          items={tape.quiz.map((item, index) => ({
            prompt: item.prompt,
            options: shuffleChoices(item.options, `${tape.id}-quiz-${index}`),
            answer: item.options[item.answer],
            why: item.why,
          }))}
          onDone={(points) => {
            setScore((current) => current + points);
            setAct('grammar');
          }}
        />
      )}

      {tape && act === 'grammar' && (
        <ChoiceAct
          title="Act 3 · Scene grammar"
          items={tape.grammar.map((item, index) => ({
            prompt: gappedLine(item),
            speaker: tape.turns.find((turn) => turn.line === item.line)?.speaker,
            reveal: item.line,
            options: shuffleChoices(item.options, `${tape.id}-grammar-${index}`),
            answer: item.answer,
            why: item.why,
          }))}
          onDone={(points) => {
            setScore((current) => current + points);
            setAct('vocab');
          }}
        />
      )}

      {tape && act === 'vocab' && (
        <VocabAct
          tape={tape}
          signedIn={signedIn}
          words={sessionWords(tape, tapped)}
          priorScore={score}
          onSeen={(nextScore, total) => setStamps(markVhsSeen(tape.id, nextScore, total))}
          onShelf={eject}
        />
      )}
    </main>
  );
}

function InsertScene({ tape, onDone }: { tape: VhsTape; onDone: () => void }) {
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  useEffect(() => {
    const timer = window.setTimeout(() => doneRef.current(), 1800);
    return () => window.clearTimeout(timer);
  }, []);
  return (
    <div className="vhs-insert" onClick={onDone}>
      <div className="vhs-insert-stack">
        <div className="vhs-vcr-deck">
          <span className="vhs-slot-label">INSERT VHS</span>
          <span className="vhs-slot" aria-hidden="true" />
          <span className="vhs-cassette" aria-hidden="true">
            <span className="vhs-reel vhs-reel-left" />
            <span className="vhs-reel vhs-reel-right" />
            <span className="vhs-cassette-label">{tape.title}</span>
          </span>
        </div>
        <button type="button" className="vhs-skip" onClick={onDone}>Tap to skip</button>
      </div>
    </div>
  );
}

function ListenAct({
  tape,
  onTapWord,
  onQuiz,
  onEject,
}: {
  tape: VhsTape;
  onTapWord: (word: string) => void;
  onQuiz: () => void;
  onEject: () => void;
}) {
  const [playing, setPlaying] = useState(false);
  const [subs, setSubs] = useState(true);
  const [elapsed, setElapsed] = useState(0);
  const [turn, setTurn] = useState(0);
  const [total, setTotal] = useState(0);
  const [ready, setReady] = useState(false);
  const [audioError, setAudioError] = useState('');
  const [osd, setOsd] = useState<'PLAY' | 'PAUSE' | 'REW'>('PLAY');
  const [osdBright, setOsdBright] = useState(true);
  const [staticBurst, setStaticBurst] = useState(!prefersReducedMotion());
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const urlsRef = useRef<string[]>([]);
  const durationsRef = useRef<number[]>([]);
  const lineRef = useRef(0);
  const playingRef = useRef(false);
  const osdTimer = useRef(0);
  const lineNodes = useRef<(HTMLParagraphElement | null)[]>([]);

  const flashOsd = (mode: 'PLAY' | 'PAUSE' | 'REW') => {
    setOsd(mode);
    setOsdBright(true);
    window.clearTimeout(osdTimer.current);
    osdTimer.current = window.setTimeout(() => setOsdBright(false), 2500);
  };

  const syncFromAudio = () => {
    const audio = audioRef.current;
    const durations = durationsRef.current;
    if (!audio || !durations.length) return;
    const next = elapsedFromCue(durations, lineRef.current, Math.round(audio.currentTime * 1000));
    setElapsed(next);
    setTurn(lineRef.current);
  };

  const stopAudio = () => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
  };

  useEffect(() => {
    flashOsd('PLAY');
    const clearStatic = window.setTimeout(() => setStaticBurst(false), 450);
    const audio = new Audio();
    audio.preload = 'auto';
    audioRef.current = audio;
    let cancelled = false;
    const load = async () => {
      try {
        const urls = await Promise.all(tape.turns.map((_, index) => loadVhsLineAudio(tape.id, index)));
        const durations = await Promise.all(urls.map((url) => measureAudioMs(url)));
        if (cancelled) return;
        urlsRef.current = urls;
        durationsRef.current = durations;
        setTotal(durations.reduce((sum, value) => sum + value, 0));
        setReady(true);
      } catch {
        if (!cancelled) setAudioError('The tape audio could not be loaded. Try PLAY again.');
      }
    };
    void load();
    const onTime = () => syncFromAudio();
    const onEnded = () => {
      if (!playingRef.current) return;
      const next = lineRef.current + 1;
      if (next >= urlsRef.current.length) {
        playingRef.current = false;
        setPlaying(false);
        setTurn(Math.max(0, urlsRef.current.length - 1));
        setElapsed(durationsRef.current.reduce((sum, value) => sum + value, 0));
        return;
      }
      void playLine(next, 0);
    };
    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('ended', onEnded);
    return () => {
      cancelled = true;
      window.clearTimeout(osdTimer.current);
      window.clearTimeout(clearStatic);
      playingRef.current = false;
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('ended', onEnded);
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    };
  }, [tape]);

  useEffect(() => {
    if (!subs) return;
    lineNodes.current[turn]?.scrollIntoView({
      block: 'nearest',
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    });
  }, [turn, subs]);

  const playLine = async (index: number, offsetMs: number) => {
    const audio = audioRef.current;
    const url = urlsRef.current[index];
    if (!audio || !url) return;
    lineRef.current = index;
    setTurn(index);
    if (audio.src !== url) audio.src = url;
    const start = () => {
      try {
        audio.currentTime = Math.max(0, offsetMs / 1000);
      } catch {
        /* some browsers reject a seek before metadata */
      }
      if (!playingRef.current) return;
      void audio.play().catch(() => {
        playingRef.current = false;
        setPlaying(false);
        setAudioError('Playback was blocked. Press PLAY again.');
      });
    };
    if (audio.readyState >= 1) start();
    else audio.onloadedmetadata = start;
    syncFromAudio();
  };

  const play = () => {
    if (!ready) {
      setAudioError('The tape is still loading.');
      return;
    }
    const durations = durationsRef.current;
    const totalMs = durations.reduce((sum, value) => sum + value, 0);
    const audio = audioRef.current;
    let startAt = audio && durations.length
      ? elapsedFromCue(durations, lineRef.current, Math.round((audio.currentTime || 0) * 1000))
      : 0;
    if (startAt >= totalMs) startAt = 0;
    const cue = cueFromDurations(durations, startAt);
    playingRef.current = true;
    setPlaying(true);
    setAudioError('');
    flashOsd('PLAY');
    void playLine(cue.index, cue.offsetMs);
  };

  const pause = () => {
    playingRef.current = false;
    setPlaying(false);
    audioRef.current?.pause();
    syncFromAudio();
    flashOsd('PAUSE');
  };

  const rewind = () => {
    const durations = durationsRef.current;
    if (!durations.length) return;
    const current = audioRef.current
      ? elapsedFromCue(durations, lineRef.current, Math.round((audioRef.current.currentTime || 0) * 1000))
      : elapsed;
    const next = rewindMs(current);
    const cue = cueFromDurations(durations, next);
    setElapsed(next);
    setTurn(cue.index);
    flashOsd('REW');
    if (playingRef.current) void playLine(cue.index, cue.offsetMs);
    else {
      lineRef.current = cue.index;
      const audio = audioRef.current;
      const url = urlsRef.current[cue.index];
      if (audio && url) {
        audio.src = url;
        audio.currentTime = cue.offsetMs / 1000;
      }
    }
  };

  const leave = () => {
    playingRef.current = false;
    stopAudio();
    onEject();
  };

  return (
    <section>
      <div className="vhs-tv">
        <div className={`vhs-screen${playing ? ' vhs-screen-play' : ''}`}>
          <TapeStill tape={tape} />
          <span className="vhs-scanlines" />
          <span className="vhs-vignette" />
          {staticBurst && <span className="vhs-static" />}
          <span className={`vhs-osd${osdBright ? '' : ' vhs-osd-soft'}`} aria-live="polite">
            {osd === 'PLAY' ? 'PLAY ▶' : osd === 'PAUSE' ? 'PAUSE ❚❚' : 'REW ◀◀'}
            <br />
            SP {formatVhsClock(elapsed)}
          </span>
        </div>
      </div>
      <div className="vhs-vcr">
        <div className="vhs-vcr-row">
          <button type="button" className="vhs-vcr-btn" onClick={rewind}>⏪ -5s</button>
          <button type="button" className="vhs-vcr-btn" onClick={playing ? pause : play}>{playing ? '⏸ PAUSE' : '▶ PLAY'}</button>
          <button type="button" className="vhs-vcr-btn" onClick={() => setSubs((value) => !value)}>{subs ? 'SUBS ON' : 'SUBS OFF'}</button>
          <button type="button" className="vhs-vcr-btn" onClick={leave}>⏏ EJECT</button>
        </div>
        <div className="vhs-progress" aria-hidden="true">
          <span style={{ width: `${total ? Math.min(100, (elapsed / total) * 100) : 0}%` }} />
        </div>
        <p className="vhs-clock">{formatVhsClock(elapsed)} / {formatVhsClock(total)}</p>
      </div>
      {audioError && <p className="vhs-note" role="status">{audioError}</p>}
      {!ready && !audioError && <p className="vhs-note">Loading the tape…</p>}
      {subs && (
        <div
          className="vhs-subs"
          onClick={(event) => {
            const target = event.target;
            if (!(target instanceof Element)) return;
            const word = target.closest('[data-lookup-word]')?.textContent ?? '';
            const clean = cleanLookupWord(word);
            if (clean) onTapWord(clean);
          }}
        >
          {tape.turns.map((item, index) => (
            <p
              key={`${item.speaker}-${index}`}
              ref={(node) => { lineNodes.current[index] = node; }}
              className={`vhs-sub${index === turn ? ' vhs-sub-on' : ''}`}
            >
              <span className="vhs-speaker">{item.speaker}</span>
              <DefinedText text={item.line} />
            </p>
          ))}
        </div>
      )}
      <p className="vhs-note">Tap a subtitle word to look it up and keep it for act 4.</p>
      <p className="vhs-note">
        <button type="button" className="vhs-btn" onClick={() => { playingRef.current = false; stopAudio(); onQuiz(); }}>Go to the quiz →</button>
      </p>
    </section>
  );
}

function ChoiceAct({
  title,
  items,
  onDone,
}: {
  title: string;
  items: { prompt: string; speaker?: string; reveal?: string; options: string[]; answer: string; why: string }[];
  onDone: (score: number) => void;
}) {
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const anchor = useQuizQuestionAnchor<HTMLDivElement>();
  const item = items[index];
  const checked = picked != null;
  const correct = picked === item.answer;

  const next = () => {
    const points = score + (correct ? 1 : 0);
    if (index + 1 >= items.length) {
      onDone(points);
      return;
    }
    setScore(points);
    setPicked(null);
    anchor.scrollNext();
    setIndex((current) => current + 1);
  };

  return (
    <section className="vhs-card" ref={anchor.ref}>
      <h2 className="vhs-title">{title}</h2>
      <p className="vhs-meta">Question {index + 1} of {items.length}</p>
      {item.speaker && <p className="vhs-meta">{item.speaker}</p>}
      <p className="vhs-lead">{item.prompt}</p>
      <div className="vhs-choices">
        {item.options.map((option, optionIndex) => (
          <button
            key={option}
            type="button"
            className={`vhs-choice${picked === option ? ' vhs-choice-on' : ''}`}
            disabled={checked}
            onClick={() => setPicked(option)}
          >
            {String.fromCharCode(65 + optionIndex)}. {option}
          </button>
        ))}
      </div>
      {checked && (
        <AnswerFeedback
          resetKey={`${title}-${index}`}
          correct={correct}
          verdict={correct ? 'Correct' : 'Not that one'}
          actionLabel={index + 1 >= items.length ? 'Continue' : 'Next'}
          onAction={next}
        >
          {item.reveal && <p>"{item.reveal}"</p>}
          <p>{item.why}</p>
        </AnswerFeedback>
      )}
    </section>
  );
}

function VocabAct({
  tape,
  signedIn,
  words,
  priorScore,
  onSeen,
  onShelf,
}: {
  tape: VhsTape;
  signedIn: boolean;
  words: VhsWord[];
  priorScore: number;
  onSeen: (score: number, total: number) => void;
  onShelf: () => void;
}) {
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [builderScore, setBuilderScore] = useState(0);
  const [card, setCard] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [saveNote, setSaveNote] = useState('');
  const [finished, setFinished] = useState(false);
  const [finalScore, setFinalScore] = useState(0);
  const anchor = useQuizQuestionAnchor<HTMLDivElement>();
  const item = tape.builder[step];
  const total = tape.quiz.length + tape.grammar.length + tape.builder.length;

  const finish = (points: number) => {
    const next = priorScore + points;
    onSeen(next, total);
    setFinalScore(next);
    setFinished(true);
  };

  const saveAll = async () => {
    if (!signedIn) {
      stashShareWords(draftsFor(tape, words));
      setSaveNote('These words are saved in this browser. Sign in to move them into your vocabulary.');
      return;
    }
    let saved = 0;
    for (const word of words) {
      const result = await saveVocabularyWord({
        term: word.term,
        meaning: word.meaning,
        example: word.quote,
        sourceType: 'listening',
        lessonTitle: tape.title,
        topic: 'Video Club',
        level: tape.level,
      });
      if (result.ok) saved += 1;
    }
    setSaveNote(saved ? `Saved ${saved} words to your vocabulary.` : 'The words could not be saved just now. You can try again.');
  };

  if (finished) {
    return (
      <section className="vhs-card">
        <h2 className="vhs-title">Tape watched</h2>
        <div className="mt-3 flex justify-center">
          <Mascot id={resultMascotId(finalScore, total)} size="md" />
        </div>
        <p className="mascot-encourage">{resultEncouragement(finalScore, total)}</p>
        <p className="vhs-lead">{tape.title} is marked on the shelf.</p>
        {signedIn ? (
          <button type="button" className="vhs-btn" onClick={() => { void saveAll(); }}>Save words to my vocabulary</button>
        ) : (
          <div className="vhs-finale-actions">
            <p className="vhs-lead">Save these words in your vocabulary for free.</p>
            <button
              type="button"
              className="vhs-btn vhs-btn-primary"
              onClick={() => {
                void saveAll().then(() => window.location.assign('/#sign-in'));
              }}
            >
              Create free account
            </button>
            <button type="button" className="vhs-btn" onClick={() => { void saveAll(); }}>Save in this browser</button>
          </div>
        )}
        {saveNote && <p className="vhs-note" role="status">{saveNote}</p>}
        <p className="vhs-finale-actions">
          <button type="button" className="vhs-btn" onClick={onShelf}>Back to Video Club</button>
        </p>
      </section>
    );
  }

  if (step < tape.builder.length && item) {
    const checked = picked != null;
    const correct = picked === item.answer;
    return (
      <section className="vhs-card" ref={anchor.ref}>
        <h2 className="vhs-title">Act 4 · Word Builder</h2>
        <p className="vhs-meta">{step + 1} of {tape.builder.length}</p>
        <p className="vhs-lead">{item.prompt}</p>
        <div className="vhs-choices">
          {shuffleChoices(item.options, `${tape.id}-builder-${step}`).map((option) => (
            <button
              key={option}
              type="button"
              className={`vhs-choice${picked === option ? ' vhs-choice-on' : ''}`}
              disabled={checked}
              onClick={() => setPicked(option)}
            >
              {option}
            </button>
          ))}
        </div>
        {checked && (
          <AnswerFeedback
            resetKey={`builder-${step}`}
            correct={correct}
            verdict={correct ? 'Correct' : 'Not that one'}
            actionLabel={step + 1 >= tape.builder.length ? 'See flashcards' : 'Next'}
            onAction={() => {
              const points = builderScore + (correct ? 1 : 0);
              setBuilderScore(points);
              if (step + 1 >= tape.builder.length) {
                setStep(tape.builder.length);
                return;
              }
              setPicked(null);
              anchor.scrollNext();
              setStep((current) => current + 1);
            }}
          >
            <p>This sentence comes from the {tape.title} scene.</p>
          </AnswerFeedback>
        )}
      </section>
    );
  }

  const flash = words[card] ?? words[0];
  return (
    <section className="vhs-card">
      <h2 className="vhs-title">Flashcards</h2>
      <p className="vhs-meta">{card + 1} of {words.length}</p>
      <button type="button" className="vhs-flash vhs-choice" onClick={() => setFlipped((value) => !value)}>
        {flipped ? (
          <span>
            <strong>{flash.meaning}</strong>
            <span className="vhs-note">{flash.note}</span>
          </span>
        ) : (
          <span>
            <strong>{flash.term}</strong>
            <span className="vhs-note">"{flash.quote}"</span>
          </span>
        )}
      </button>
      <p className="vhs-note">Tap the card to flip it.</p>
      <button
        type="button"
        className="vhs-btn"
        onClick={() => {
          if (card + 1 >= words.length) {
            finish(builderScore);
            return;
          }
          setFlipped(false);
          setCard((current) => current + 1);
        }}
      >
        {card + 1 >= words.length ? 'Finish the tape' : 'Next card'}
      </button>
    </section>
  );
}